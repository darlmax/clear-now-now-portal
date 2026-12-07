import "server-only";
import { db, nowIso, uid } from "./db";
import type { FxState } from "./quote";
import type { FxKind, FxRate } from "./types";

const FEED = "https://open.er-api.com/v6/latest/USD";

export const FX_LABEL: Record<FxKind, string> = {
  customs: "Customs rate (duty and VAT)",
  supplier: "Supplier rate (what we pay US suppliers)",
  customer: "Customer quote rate (US$ lines on quotes)",
};
export const FX_NOTE: Record<FxKind, string> = {
  customs: "The rate Nigeria Customs uses on the PAAR. Take it from a recent PAAR or the agent. The market feed never changes it.",
  supplier: "The commercial rate at which we buy dollars to pay towing, filing, freight and insurance.",
  customer: "The rate shown to clients for US$ lines. Usually the supplier rate plus the buffer the founders set.",
};
const ymd = (d = new Date()) => d.toISOString().slice(0, 10);

/** The rate in force for a kind: the latest approved entry whose effective date has started. */
export async function currentFx(kind: FxKind): Promise<FxRate | null> {
  const rows = (await db.list("fx_rates", { where: { kind, status: "approved" } })).filter((r) => r.effective_date <= ymd());
  rows.sort((a, b) => (a.effective_date === b.effective_date ? (a.approved_at ?? a.created_at) < (b.approved_at ?? b.created_at) ? 1 : -1 : a.effective_date < b.effective_date ? 1 : -1));
  return rows[0] ?? null;
}

export function fxState(r: FxRate | null): FxState {
  if (!r) return { rate: 0, verified: false, expired: true, source: "none" };
  return {
    rate: Number(r.rate),
    // Seeded placeholder rates have no approver: they are not verified.
    verified: Boolean(r.approved_by),
    expired: Boolean(r.expires_at && r.expires_at < ymd()),
    source: r.source,
  };
}

export async function fxBook(): Promise<Record<FxKind, FxState>> {
  const [customs, supplier, customer] = await Promise.all([currentFx("customs"), currentFx("supplier"), currentFx("customer")]);
  return { customs: fxState(customs), supplier: fxState(supplier), customer: fxState(customer) };
}

/**
 * Market US$ to naira rate, for reference. It may only be PROPOSED as the supplier rate:
 * a person must approve it, and it never touches the Customs or customer rate.
 */
export async function fetchMarketRate(): Promise<{ ok: boolean; rate?: number; message: string }> {
  try {
    const res = await fetch(FEED, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const j = await res.json();
    const rate = Number(j?.rates?.NGN);
    if (!res.ok || !(rate > 100)) return { ok: false, message: "The exchange-rate feed didn't answer. Try again later or type the rate in." };
    return { ok: true, rate: Math.round(rate * 100) / 100, message: `Market rate today: ₦${(Math.round(rate * 100) / 100).toLocaleString()} per US$.` };
  } catch (e) {
    return { ok: false, message: `The exchange-rate feed failed: ${(e as Error).message}` };
  }
}

/** A new pending rate entry; applied only when a different authorised person approves it. */
export async function proposeFx(p: { kind: FxKind; rate: number; source: string; effective_date: string; expires_at: string | null; by: string | null }) {
  const row: FxRate = {
    id: uid(),
    kind: p.kind,
    rate: p.rate,
    source: p.source,
    effective_date: p.effective_date,
    expires_at: p.expires_at,
    status: "pending_approval",
    created_by: p.by,
    approved_by: null,
    approved_at: null,
    created_at: nowIso(),
  };
  await db.insert("fx_rates", row);
  return row;
}
