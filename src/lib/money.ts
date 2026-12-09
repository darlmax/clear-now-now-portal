import "server-only";
import { db } from "./db";
import { financeBook } from "./finance";
import { profitAndLoss, shareOut, type Period as PnlPeriod } from "./pnl";
import { getConfig, shareFor } from "./settings";

const pad = (n: number) => String(n).padStart(2, "0");
export const monthOf = (d: string) => d.slice(0, 7);
export const thisMonth = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}`;
};
export function monthPeriod(m: string): PnlPeriod {
  const [y, mm] = m.split("-").map(Number);
  const last = new Date(y, mm, 0).getDate();
  return { from: `${m}-01`, to: `${m}-${pad(last)}`, label: new Date(y, mm - 1, 1).toLocaleString("en-GB", { month: "short", year: "numeric" }) };
}
/** Every month from the first recorded activity to this month. */
export async function allMonths(): Promise<string[]> {
  const [ships, exps, lines] = await Promise.all([db.list("shipments"), db.list("expenses"), db.list("bank_lines")]);
  const first = [...ships.map((s) => s.created_at.slice(0, 7)), ...exps.map((e) => e.spent_on.slice(0, 7)), ...lines.map((l) => l.date.slice(0, 7))].sort()[0] ?? thisMonth();
  const out: string[] = [];
  let [y, m] = first.split("-").map(Number);
  const end = thisMonth();
  for (let i = 0; i < 240; i++) {
    const k = `${y}-${pad(m)}`;
    out.push(k);
    if (k >= end) break;
    m++;
    if (m > 12) ((m = 1), y++);
  }
  return out;
}

/** Month by month: net profit, then tax, then retention, then partners, using the split that applied in that month. */
export async function monthlyShares() {
  const months = await allMonths();
  const [{ statements }, ps, periods] = await Promise.all([profitAndLoss(months.map(monthPeriod)), getConfig("profit_share"), db.list("periods")]);
  return months.map((m, i) => {
    const v = shareFor(ps, m);
    const r = shareOut(statements[i].netProfit, { ...ps, ...v });
    return { month: m, net: statements[i].netProfit, version: v.effective_from, ...r, closed: periods.find((p) => p.id === m)?.status === "closed" };
  });
}

/**
 * What can safely be shared out (Founders' Agreement section 5 and the owner's review section 4):
 * reconciled cash, less customer funds, unearned fees, obligations, tax set aside and the part kept in
 * the business, and never more than partners' entitlement from closed months not yet paid out.
 */
export async function moneyPosition() {
  const [book, lines, liabilities, dists, shares] = await Promise.all([financeBook({}), db.list("bank_lines"), db.list("liabilities"), db.list("distributions"), monthlyShares()]);
  const t = book.totals;
  const cash = lines.reduce((a, l) => a + Number(l.amount_ngn), 0);
  const unmatched = lines.filter((l) => !l.matched_kind).length;
  const customerFunds = t.clientFundsHeld;
  const supplierOwed = t.supplierOwed;
  const refundsOwed = t.refundsOpen + t.owedToClients;
  // Client money we must keep: what we hold for them, or what we owe for them, whichever is larger.
  const reservedForClients = Math.max(customerFunds, supplierOwed + refundsOwed);
  // Fee received for files not yet delivered: not yet earned.
  const unearned = book.files.filter((f) => f.s.status !== "completed" && f.s.status !== "cancelled").reduce((a, f) => a + f.L.feeEarned, 0);
  const open = liabilities.filter((l) => l.status === "open");
  const liab = (k: string) => open.filter((l) => l.kind === k).reduce((a, l) => a + Number(l.amount_ngn), 0);
  const chargebacks = liab("chargeback");
  const accrued = liab("accrued") + liab("other");
  const taxPaid = liabilities.filter((l) => l.kind === "tax" && l.status === "paid").reduce((a, l) => a + Number(l.amount_ngn), 0);
  const taxProvision = shares.reduce((a, s) => a + s.tax, 0);
  const taxReserve = Math.max(0, taxProvision - taxPaid) + liab("tax");
  const retained = shares.reduce((a, s) => a + s.retained, 0);
  const entitlementClosed = shares.filter((s) => s.closed).reduce((a, s) => a + s.distributable, 0);
  const distributed = dists.filter((d) => d.status !== "rejected").reduce((a, d) => a + Number(d.total_ngn), 0);
  const entitlementLeft = Math.max(0, entitlementClosed - distributed);
  const freeCash = cash - reservedForClients - unearned - chargebacks - accrued - taxReserve - retained;
  const available = Math.max(0, Math.min(freeCash, entitlementLeft));
  return {
    cash,
    bankLines: lines.length,
    unmatched,
    customerFunds,
    supplierOwed,
    refundsOwed,
    reservedForClients,
    unearned,
    chargebacks,
    accrued,
    taxProvision,
    taxPaid,
    taxReserve,
    retained,
    entitlementClosed,
    distributed,
    entitlementLeft,
    freeCash,
    available,
    feeReceived: t.feeEarned,
    received: t.received,
  };
}
export type MoneyPosition = Awaited<ReturnType<typeof moneyPosition>>;

/** Is a month closed? Closed months can't take new or changed entries. */
export async function isClosed(day: string) {
  if (!/^\d{4}-\d{2}/.test(day)) return false;
  return (await db.get("periods", { id: day.slice(0, 7) }))?.status === "closed";
}

/**
 * Reconciliation check for a month: every bank line is matched, and every client payment, refund and
 * supplier payment recorded that month has a matching bank line.
 */
export async function reconciliationFor(month: string) {
  const [lines, payments, refunds, actuals, expenses] = await Promise.all([db.list("bank_lines"), db.list("payments"), db.list("refunds"), db.list("cost_actuals"), db.list("expenses")]);
  const inM = (d: string | null | undefined) => !!d && d.slice(0, 7) === month;
  const ml = lines.filter((l) => inM(l.date));
  const matchedIds = new Set(lines.filter((l) => l.matched_id).map((l) => `${l.matched_kind}:${l.matched_id}`));
  const missing: { kind: string; id: string; label: string; amount: number; date: string }[] = [];
  for (const p of payments.filter((x) => x.status === "paid" && inM(x.paid_at)))
    if (!matchedIds.has(`payment:${p.id}`)) missing.push({ kind: "payment", id: p.id, label: `Client payment: ${p.label} (${p.reference})`, amount: p.amount_ngn, date: (p.paid_at ?? "").slice(0, 10) });
  for (const r of refunds.filter((x) => x.status === "paid" && inM(x.paid_at)))
    if (!matchedIds.has(`refund:${r.id}`)) missing.push({ kind: "refund", id: r.id, label: `Refund ${r.reference ?? ""}`, amount: -r.amount_ngn, date: (r.paid_at ?? "").slice(0, 10) });
  for (const a of actuals.filter((x) => x.status === "approved" && inM(x.supplier_paid_at)))
    if (!matchedIds.has(`supplier:${a.id}`)) missing.push({ kind: "supplier", id: a.id, label: `Supplier payment: ${a.supplier || a.line_key}`, amount: -a.amount_ngn, date: (a.supplier_paid_at ?? "").slice(0, 10) });
  for (const e of expenses.filter((x) => x.status === "active" && x.approval === "approved" && x.kind === "expense" && inM(x.spent_on)))
    if (!matchedIds.has(`expense:${e.id}`)) missing.push({ kind: "expense", id: e.id, label: `Expense: ${e.category}, ${e.description}`, amount: -e.amount_ngn, date: e.spent_on });
  const unmatched = ml.filter((l) => !l.matched_kind);
  return { lines: ml, unmatched, missing, ok: unmatched.length === 0 && missing.length === 0 };
}
