import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { CRON_SECRET } from "@/lib/config";
import { db, nowIso } from "@/lib/db";
import { daysBetween } from "@/lib/format";
import { fetchMarketRate, proposeFx } from "@/lib/fx";
import { alertOps, notifyCustomer, notifyStaff } from "@/lib/notify";
import { requestApproval } from "@/lib/approvals";
import { getConfig } from "@/lib/settings";
import { docChecklist, SENSITIVE_KINDS, stageByKey } from "@/lib/stages";
import { purgeUpload } from "@/lib/storage";
import { portClock } from "@/lib/workflow";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ngn = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const SYSTEM = { id: "system", full_name: "Daily job", role: "owner" as const };

/**
 * Daily jobs. Run once a day from the hosting panel's Cron Jobs:
 *   curl -s "https://<your-site>/api/cron?key=<CRON_SECRET>"
 * Safe to run more often: each reminder goes out at most once a day. Any failing job
 * alerts the team by email instead of failing silently.
 */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") ?? req.headers.get("x-cron-key") ?? "";
  if (!CRON_SECRET) return NextResponse.json({ error: "Set CRON_SECRET first" }, { status: 503 });
  if (!same(key, CRON_SECRET)) return NextResponse.json({ error: "wrong key" }, { status: 401 });

  const done: string[] = [];
  const failed: string[] = [];
  const now = new Date();
  const job = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      failed.push(`${name}: ${(e as Error).message}`);
    }
  };

  // 1. Optional: propose today's market rate as the SUPPLIER rate (a person still approves it).
  await job("fx", async () => {
    const on = Number((await db.get("rate_settings", { key: "fx_auto_propose" }))?.value) === 1;
    if (!on) return;
    const pendingToday = (await db.list("fx_rates", { where: { kind: "supplier", status: "pending_approval" } })).some((r) => r.created_at.slice(0, 10) === nowIso().slice(0, 10));
    if (pendingToday) return;
    const m = await fetchMarketRate();
    if (!m.ok || !m.rate) throw new Error(m.message);
    const today = nowIso().slice(0, 10);
    const fx = await proposeFx({ kind: "supplier", rate: m.rate, source: "Market feed (daily job)", effective_date: today, expires_at: null, by: null });
    await requestApproval(SYSTEM, { kind: "fx_rate", summary: `Supplier rate: ₦${m.rate.toLocaleString()} per US$ (market feed)`, payload: { fx_id: fx.id, kind: "supplier", rate: m.rate }, reason: m.message });
    done.push(`fx proposed ${m.rate}`);
  });

  const ships = (await db.list("shipments")).filter((s) => s.status !== "completed" && s.status !== "cancelled");

  // 2. Bills due within a day, or overdue: one reminder a day.
  await job("payment reminders", async () => {
    for (const p of await db.list("payments", { where: { status: "due" } })) {
      const hoursLeft = (new Date(p.due_at).getTime() - now.getTime()) / 3_600_000;
      const recent = p.last_reminder_at && now.getTime() - new Date(p.last_reminder_at).getTime() < 20 * 3_600_000;
      if (hoursLeft > 24 || recent) continue;
      const s = ships.find((x) => x.id === p.shipment_id);
      if (!s) continue;
      const overdue = hoursLeft < 0;
      await notifyCustomer(
        s.user_id,
        overdue ? "Payment overdue" : "Payment due tomorrow",
        overdue
          ? `${s.ref}: ${p.label} of ${ngn(p.amount_ngn)} is overdue. Late payment can hold the next step, and port storage that results is charged to you.`
          : `${s.ref}: ${p.label} of ${ngn(p.amount_ngn)} is due by tomorrow.`,
        `/shipments/${s.id}`,
      );
      if (overdue) await notifyStaff(`Overdue payment on ${s.ref}`, `${p.label}, ${ngn(p.amount_ngn)}, was due ${p.due_at.slice(0, 10)}.`, `/admin/shipments/${s.id}`, "payments.confirm");
      await db.update("payments", { id: p.id }, { last_reminder_at: nowIso() });
      done.push(`reminder ${s.ref} ${p.label}`);
    }
  });

  // 3. Port time: warn two days before storage or demurrage starts, then daily while it runs.
  await job("port clock", async () => {
    const pt = await getConfig("port_times");
    for (const s of ships) {
      const c = portClock(s, pt, now);
      if (!c || s.port_alert_day >= c.day + 1) continue;
      const left = Math.min(c.storageDaysLeft ?? 99, c.demurrageDaysLeft ?? 99);
      if (left > 2) continue;
      await db.update("shipments", { id: s.id }, { port_alert_day: c.day + 1 });
      const which = (c.storageDaysLeft ?? 99) <= (c.demurrageDaysLeft ?? 99) ? "terminal storage" : "shipping-line demurrage";
      const msg = left < 0 ? `${which} has been running for ${-left} day(s)` : left === 0 ? `${which} starts today` : `${which} starts in ${left} day(s)`;
      await notifyStaff(`Port time on ${s.ref}: ${msg}`, `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}, day ${c.day} at ${s.terminal ?? "terminal not set"}.`, `/admin/shipments/${s.id}`);
      await notifyCustomer(s.user_id, "Port charges warning", `${s.ref}: ${msg}. Please settle anything outstanding so we can release your car before more charges build up.`, `/shipments/${s.id}`);
      done.push(`port ${s.ref} ${msg}`);
    }
  });

  // 4. Missing required documents: remind the client every few days until uploaded.
  await job("document reminders", async () => {
    const every = Number((await db.get("rate_settings", { key: "doc_reminder_days" }))?.value) || 2;
    for (const s of ships) {
      const checked = stageByKey(s.service, "docs_checked");
      if (checked && s.current_stage >= checked.no) continue;
      if (s.last_doc_reminder_at && daysBetween(s.last_doc_reminder_at, now) < every) continue;
      const docs = await db.list("documents", { where: { shipment_id: s.id } });
      const missing = docChecklist(s.service).filter((d) => d.required && !docs.some((x) => x.kind === d.kind));
      if (!missing.length) continue;
      await notifyCustomer(s.user_id, "Documents still needed", `${s.ref}: we still need ${missing.map((m) => m.label.split(". ")[0]).join(", ")}. Upload them in the portal so we can keep your car moving.`, `/shipments/${s.id}#documents`);
      await db.update("shipments", { id: s.id }, { last_doc_reminder_at: nowIso() });
      done.push(`docs ${s.ref}`);
    }
  });

  // 5. Retention: ID and tax documents of finished files are deleted after the retention period. The record stays.
  await job("retention", async () => {
    const { retention_days } = await getConfig("policies");
    if (!(retention_days > 0)) return;
    const finished = new Map((await db.list("shipments")).filter((s) => s.status === "completed" || s.status === "cancelled").map((s) => [s.id, s]));
    for (const d of await db.list("documents")) {
      const s = finished.get(d.shipment_id);
      if (!s || d.purged_at || !SENSITIVE_KINDS.has(d.kind) || daysBetween(s.updated_at, now) < retention_days) continue;
      purgeUpload(d.path);
      await db.update("documents", { id: d.id }, { purged_at: nowIso() });
      await audit(null, "document.purged", "document", d.id, { shipmentId: s.id, reason: `Retention ${retention_days} days` });
      done.push(`purged ${s.ref} ${d.kind}`);
    }
  });

  // 6. Tidy expired sign-ins and links.
  await job("sessions", async () => {
    for (const t of ["sessions", "auth_tokens"] as const) {
      for (const r of await db.list(t)) if (new Date(r.expires_at) < now) await db.remove(t, { id: r.id });
    }
  });

  if (failed.length) await alertOps("Daily job problems", failed.join("\n"));
  return NextResponse.json({ ok: failed.length === 0, at: nowIso(), done, failed }, { status: failed.length ? 500 : 200 });
}
