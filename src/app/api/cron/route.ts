import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { CRON_SECRET } from "@/lib/config";
import { db, nowIso } from "@/lib/db";
import { daysBetween } from "@/lib/format";
import { updateFxFromFeed } from "@/lib/fx";
import { notifyCustomer, notifyStaff } from "@/lib/notify";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ngn = (n: number) => `₦${Math.round(n).toLocaleString()}`;

/**
 * Daily jobs. Run it once a day from the hosting panel's Cron Jobs:
 *   curl -s "https://<your-site>/api/cron?key=<CRON_SECRET>"
 * Safe to run more often: each reminder goes out at most once a day.
 */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") ?? req.headers.get("x-cron-key") ?? "";
  if (!CRON_SECRET) return NextResponse.json({ error: "Set CRON_SECRET first" }, { status: 503 });
  if (!same(key, CRON_SECRET)) return NextResponse.json({ error: "wrong key" }, { status: 401 });

  const done: string[] = [];
  const now = new Date();

  // 1. Exchange rate
  const auto = (await db.get("rate_settings", { key: "fx_auto_update" }))?.value;
  if (Number(auto) === 1) done.push(`fx: ${(await updateFxFromFeed(true)).message}`);

  // 2. Bills due within a day, or overdue: one reminder a day
  const due = await db.list("payments", { where: { status: "due" } });
  for (const p of due) {
    const hoursLeft = (new Date(p.due_at).getTime() - now.getTime()) / 3_600_000;
    const recent = p.last_reminder_at && now.getTime() - new Date(p.last_reminder_at).getTime() < 20 * 3_600_000;
    if (hoursLeft > 24 || recent) continue;
    const s = await db.get("shipments", { id: p.shipment_id });
    if (!s || s.status === "cancelled") continue;
    const overdue = hoursLeft < 0;
    await notifyCustomer(
      s.user_id,
      overdue ? "Payment overdue" : "Payment due tomorrow",
      overdue
        ? `${s.ref}: payment ${p.pay_stage} of ${ngn(p.amount_ngn)} (${p.label}) is overdue. Late payment can delay clearing, and port storage is charged to you.`
        : `${s.ref}: payment ${p.pay_stage} of ${ngn(p.amount_ngn)} (${p.label}) is due by tomorrow.`,
      `/shipments/${s.id}`,
    );
    if (overdue) await notifyStaff(`Overdue payment on ${s.ref}`, `Payment ${p.pay_stage}, ${ngn(p.amount_ngn)}, was due ${p.due_at.slice(0, 10)}.`, `/admin/shipments/${s.id}`);
    await db.update("payments", { id: p.id }, { last_reminder_at: nowIso() });
    done.push(`reminder ${s.ref} pay ${p.pay_stage}`);
  }

  // 3. Port clock: warn at day 20, 25 and 30 of the free window
  const ships = await db.list("shipments");
  for (const s of ships) {
    if (s.service !== "full" || !s.arrived_at || s.current_stage >= 13 || s.status === "completed" || s.status === "cancelled") continue;
    const day = daysBetween(s.arrived_at, now);
    const level = [30, 25, 20].find((d) => day >= d);
    if (!level || (s.port_alert_day ?? 0) >= level) continue;
    await db.update("shipments", { id: s.id }, { port_alert_day: level });
    await notifyStaff(
      `Port clock day ${day} on ${s.ref}`,
      `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model} has been in port ${day} days (${s.terminal ?? "terminal not set"}). Cars uncleared after 30 days become overtime cargo.`,
      `/admin/shipments/${s.id}`,
    );
    if (level >= 25)
      await notifyCustomer(s.user_id, "Port deadline approaching", `${s.ref}: your car has been in port ${day} days. Please settle anything outstanding so we can clear it inside the 30-day window.`, `/shipments/${s.id}`);
    done.push(`port clock ${s.ref} day ${day}`);
  }

  // 4. Tidy expired sign-ins and reset links
  for (const t of ["sessions", "auth_tokens"] as const) {
    for (const r of await db.list(t)) if (new Date(r.expires_at) < now) await db.remove(t, { id: r.id });
  }

  return NextResponse.json({ ok: true, at: nowIso(), done });
}
