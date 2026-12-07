import "server-only";
import { db, nowIso, uid } from "./db";
import { fxBook } from "./fx";
import type { RateBook } from "./quote";
import { isStaff } from "./roles";
import type { Profile, Quote, QuoteInput, QuoteResult, Shipment } from "./types";

export async function getRateBook(): Promise<RateBook> {
  const [settings, freight, towing, delivery, refs, fx] = await Promise.all([
    db.list("rate_settings", { order: ["sort", "asc"] }),
    db.list("freight_lanes"),
    db.list("towing_zones", { order: ["zip_from", "asc"] }),
    db.list("delivery_zones", { order: ["sort", "asc"] }),
    db.list("reference_values"),
    fxBook(),
  ]);
  return {
    settings: Object.fromEntries(settings.map((s) => [s.key, Number(s.value)])),
    unverified: settings.filter((s) => s.verify && !s.verified_at).map((s) => s.key),
    fx,
    freight,
    towing,
    delivery,
    refs,
  };
}

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomRef(prefix: string, n = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return prefix + Array.from(bytes, (b) => ALPHA[b % ALPHA.length]).join("");
}

export async function saveQuote(input: QuoteInput, result: Extract<QuoteResult, { ok: true }>, userId: string | null) {
  const created = new Date();
  const q: Quote = {
    id: uid(),
    ref: randomRef("CNN-Q-"),
    user_id: userId,
    input,
    lines: result.lines,
    total_ngn: result.total_ngn,
    low_ngn: result.low_ngn,
    high_ngn: result.high_ngn,
    fx_rate: result.fx_rate,
    fx_snapshot: result.fx,
    us_port: result.us_port,
    indicative: result.indicative,
    warnings: result.warnings,
    review: result.review,
    rate_version: result.rate_version,
    created_at: created.toISOString(),
    expires_at: new Date(created.getTime() + result.valid_days * 86_400_000).toISOString(),
  };
  return db.insert("quotes", q);
}

export async function nextShipmentRef() {
  const year = new Date().getFullYear();
  const rows = await db.list("shipments");
  const n = rows.reduce((m, r) => (r.ref.startsWith(`CNN-${year}-`) ? Math.max(m, Number(r.ref.slice(9)) || 0) : m), 0) + 1;
  return `CNN-${year}-${String(n).padStart(6, "0")}`;
}

/** Returns the shipment only if the user owns it or is staff. */
export async function getShipmentFor(user: Profile, id: string): Promise<Shipment | null> {
  const s = await db.get("shipments", { id });
  if (!s) return null;
  if (!isStaff(user.role) && s.user_id !== user.id) return null;
  return s;
}

/**
 * Everything on a file. `forClient` strips what a client must never see: internal staff
 * notes, bills still waiting for staff approval, unapproved costs and superseded records.
 */
export async function loadShipmentBundle(s: Shipment, opts: { forClient?: boolean } = {}) {
  const [quote, events, messagesAll, paymentsAll, actualsAll, documents, owner, refunds, approvals, staffList] = await Promise.all([
    db.get("quotes", { id: s.quote_id }),
    db.list("stage_events", { where: { shipment_id: s.id }, order: ["created_at", "asc"] }),
    db.list("messages", { where: { shipment_id: s.id }, order: ["created_at", "asc"] }),
    db.list("payments", { where: { shipment_id: s.id }, order: ["pay_stage", "asc"] }),
    db.list("cost_actuals", { where: { shipment_id: s.id } }),
    db.list("documents", { where: { shipment_id: s.id }, order: ["created_at", "asc"] }),
    db.get("profiles", { id: s.user_id }),
    db.list("refunds", { where: { shipment_id: s.id }, order: ["created_at", "asc"] }),
    opts.forClient ? Promise.resolve([]) : db.list("approvals", { where: { shipment_id: s.id }, order: ["created_at", "desc"] }),
    opts.forClient ? Promise.resolve([]) : db.list("profiles").then((ps) => ps.filter((p) => isStaff(p.role))),
  ]);
  const messages = opts.forClient ? messagesAll.filter((m) => !m.internal) : messagesAll;
  const payments = opts.forClient ? paymentsAll.filter((p) => p.status !== "pending_approval" && p.status !== "void") : paymentsAll;
  const actuals = opts.forClient ? actualsAll.filter((a) => a.status === "approved") : actualsAll;
  return { quote, events, messages, payments, actuals, documents, owner, refunds, approvals, staff: staffList };
}
export type ShipmentBundle = Awaited<ReturnType<typeof loadShipmentBundle>>;

export async function touchShipment(id: string, patch: Partial<Shipment> = {}) {
  await db.update("shipments", { id }, { ...patch, updated_at: nowIso() });
}

export { baselineLinesPure as baselineLines } from "./lines";
