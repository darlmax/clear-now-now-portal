import { fileTitle } from "@/lib/file-title";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { CRON_SECRET, SITE_URL } from "@/lib/config";
import { db, nowIso } from "@/lib/db";
import { daysBetween } from "@/lib/format";
import { fetchMarketRate, proposeFx } from "@/lib/fx";
import { alertOps, notifyClient, notifyFileStaff, notifyStaff, sendEmail } from "@/lib/notify";
import { requestApproval } from "@/lib/approvals";
import { alertFounders, govOf } from "@/lib/governance";
import { getConfig, syncContent } from "@/lib/settings";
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

  await syncContent();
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
      await notifyClient(s.user_id, overdue ? "payment_overdue" : "payment_due_soon", { ref: s.ref, label: p.label, amount: ngn(p.amount_ngn) }, `/shipments/${s.id}`);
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
      await notifyFileStaff(s, `Port time on ${s.ref}: ${msg}`, `${fileTitle(s)}, day ${c.day} at ${s.terminal ?? "terminal not set"}.`, `/admin/shipments/${s.id}`, "shipments.assign", ["shipments.assign"]);
      await notifyClient(s.user_id, "port_warning", { ref: s.ref, detail: msg }, `/shipments/${s.id}`);
      done.push(`port ${s.ref} ${msg}`);
    }
  });

  // 4. Missing required documents: remind the client every few days until uploaded.
  await job("document reminders", async () => {
    const every = Number((await db.get("rate_settings", { key: "doc_reminder_days" }))?.value) || 2;
    for (const s of ships) {
      const checked = stageByKey(s.service, "docs_checked", s.cargo);
      if (checked && s.current_stage >= checked.no) continue;
      if (s.last_doc_reminder_at && daysBetween(s.last_doc_reminder_at, now) < every) continue;
      const docs = await db.list("documents", { where: { shipment_id: s.id } });
      const missing = docChecklist(s.service, s.cargo).filter((d) => d.required && !docs.some((x) => x.kind === d.kind && x.review_status !== "rejected"));
      if (!missing.length) continue;
      await notifyClient(s.user_id, "docs_needed", { ref: s.ref, docs: missing.map((m) => m.label.split(". ")[0]).join(", ") }, `/shipments/${s.id}#documents`);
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
  // Founders' rules: emergency payments not reconciled in time, and complaints past their response time.
  await job("emergency reconcile", async () => {
    for (const a of await db.list("approvals", { where: { status: "approved" } })) {
      const e = govOf(a)?.emergency;
      if (!e || e.reconciled_at || new Date(e.reconcile_by) > now) continue;
      await alertFounders("Emergency payment not reconciled", `${a.summary} was paid under the emergency rule and was due to be reconciled by ${e.reconcile_by.slice(0, 16).replace("T", " ")}. Check the invoice and bank line, then confirm it in Founders' controls.`, "/admin/governance");
      done.push(`emergency overdue ${a.id}`);
    }
  });
  await job("complaints", async () => {
    const late = (await db.list("complaints")).filter((c) => c.status !== "resolved" && c.status !== "closed" && c.due_at && new Date(c.due_at) < now);
    if (late.length) await notifyStaff(`${late.length} complaint(s) past their response time`, late.map((c) => `${c.ref}: ${c.subject}`).join("; "), "/admin/complaints", "messages.client");
  });

  // Quote reminders, only where the client ticked "remind me": after 2 days, then after 6. Never more than two.
  await job("quote reminders", async () => {
    const booked = new Set((await db.list("shipments")).map((x) => x.quote_id));
    const profiles = await db.list("profiles");
    for (const q of await db.list("quotes", { where: { followup_opt_in: true } })) {
      const sent = q.followups_sent ?? 0;
      const age = (now.getTime() - new Date(q.created_at).getTime()) / 86_400_000;
      if (booked.has(q.id) || sent >= 2 || new Date(q.expires_at) < now || age < (sent === 0 ? 2 : 6)) continue;
      const p = q.user_id ? profiles.find((x) => x.id === q.user_id) : null;
      const to = p?.email || q.followup_email || "";
      if (!to) continue;
      const link = `${SITE_URL}/quote/${q.ref}`;
      await sendEmail(
        p?.id ?? null,
        to,
        `Your Clear Now Now quote ${q.ref}`,
        `${p ? `Hello ${p.full_name.split(" ")[0]},\n\n` : ""}You asked us to remind you about your quote ${q.ref}. It is held until ${q.expires_at.slice(0, 10)}.\n\nView or book it: ${link}\n\nTo stop these reminders, open the same link and choose "Stop reminders".${sent === 1 ? " This is the last reminder." : ""}`,
      );
      await db.update("quotes", { id: q.id }, { followups_sent: sent + 1 });
      done.push(`quote reminder ${q.ref}`);
    }
  });

  await job("sessions", async () => {
    for (const t of ["sessions", "auth_tokens"] as const) {
      for (const r of await db.list(t)) if (new Date(r.expires_at) < now) await db.remove(t, { id: r.id });
    }
  });

  if (failed.length) await alertOps("Daily job problems", failed.join("\n"));
  return NextResponse.json({ ok: failed.length === 0, at: nowIso(), done, failed }, { status: failed.length ? 500 : 200 });
}
