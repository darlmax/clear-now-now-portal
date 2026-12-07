import { baselineLinesPure } from "./lines";
import type { CostActual, Payment, Quote, QuoteLine, Refund, Shipment } from "./types";

export type LedgerRow = {
  key: string;
  label: string;
  payee: "third_party" | "company";
  quoted: number;
  /** Approved real cost. */
  actual: number | null;
  /** Real cost waiting for a second approver. */
  pending: number | null;
  variance: number | null;
  evidence: string | null;
  supplierPaid: boolean;
};

export type Ledger = {
  rows: LedgerRow[];
  fee: number;
  feeEarned: number;
  passQuoted: number;
  passActual: number;
  billed: number;
  received: number;
  outstanding: number;
  refunded: number;
  refundsOpen: number;
  supplierPaid: number;
  supplierOwed: number;
  /** All third-party lines have an approved real cost. */
  settled: boolean;
  /** Money left after third-party costs and our fee: positive = owed back to the client (savings/overpayment), negative = client owes. */
  clientBalance: number | null;
  estimatedMargin: number;
  /** US$ lines priced at the customer rate above the supplier rate: a buffer, returned if unused (per policy). */
  fxBuffer: number;
  realizedMargin: number | null;
};

const feeShare = (p: Payment, fee: number, service: string) => {
  if (p.kind !== "stage") return 0;
  if (service === "ship_only" || service === "ship_support") return p.pay_stage === 1 ? fee : 0;
  if (p.pay_stage === 1) return Math.round(fee / 2);
  if (p.pay_stage === 4) return fee - Math.round(fee / 2);
  return 0;
};

/**
 * Quote vs actual, customer funds, supplier costs and company fee for one file, kept apart
 * so duty and freight pass-through are never counted as Clear Now Now income.
 */
export function shipmentLedger(s: Shipment, quote: Quote | null, payments: Payment[], actuals: CostActual[], refunds: Refund[]): Ledger {
  const lines: QuoteLine[] = baselineLinesPure(s, quote?.lines);
  const live = payments.filter((p) => p.status !== "void" && p.status !== "pending_approval");
  const rows: LedgerRow[] = lines.map((l) => {
    const a = actuals.find((x) => x.line_key === l.key);
    const actual = a?.status === "approved" ? a.amount_ngn : null;
    return {
      key: l.key,
      label: l.label,
      payee: l.key === "our_fee" ? "company" : "third_party",
      quoted: l.ngn,
      actual: l.key === "our_fee" ? l.ngn : actual,
      pending: a?.status === "pending_approval" ? a.amount_ngn : null,
      variance: l.key === "our_fee" ? 0 : actual === null ? null : actual - l.ngn,
      evidence: a?.receipt_path ?? null,
      supplierPaid: Boolean(a?.supplier_paid_at),
    };
  });
  // Extra bills and debit notes are third-party pass-through: quoted 0, billed separately.
  for (const p of live.filter((x) => x.kind !== "stage")) {
    const a = actuals.find((x) => x.line_key === `extra:${p.id}`);
    rows.push({
      key: `extra:${p.id}`,
      label: `${p.kind === "debit_note" ? "Debit note" : "Extra bill"}: ${p.label}`,
      payee: "third_party",
      quoted: 0,
      actual: a?.status === "approved" ? a.amount_ngn : null,
      pending: a?.status === "pending_approval" ? a.amount_ngn : null,
      variance: a?.status === "approved" ? a.amount_ngn - p.amount_ngn : null,
      evidence: a?.receipt_path ?? p.evidence_path,
      supplierPaid: Boolean(a?.supplier_paid_at),
    });
  }
  const fee = lines.find((l) => l.key === "our_fee")?.ngn ?? 0;
  const third = rows.filter((r) => r.payee === "third_party");
  const passQuoted = third.reduce((a, r) => a + r.quoted, 0);
  const passActual = third.reduce((a, r) => a + (r.actual ?? 0), 0);
  const received = live.filter((p) => p.status === "paid").reduce((a, p) => a + p.amount_ngn, 0);
  const refunded = refunds.filter((r) => r.status === "paid").reduce((a, r) => a + r.amount_ngn, 0);
  const settled = third.length > 0 && third.every((r) => r.actual !== null);
  const supplierPaid = actuals.filter((a) => a.status === "approved" && a.supplier_paid_at).reduce((x, a) => x + a.amount_ngn, 0);
  const net = received - refunded - passActual;
  const clientBalance = settled ? net - fee : null;
  const fxSpread = lines.reduce((a, l) => a + (l.usd && quote?.fx_snapshot ? l.usd * (quote.fx_snapshot.customer - quote.fx_snapshot.supplier) : 0), 0);
  return {
    rows,
    fee,
    feeEarned: live.filter((p) => p.status === "paid").reduce((a, p) => a + feeShare(p, fee, s.service), 0),
    passQuoted,
    passActual,
    billed: live.reduce((a, p) => a + p.amount_ngn, 0),
    received,
    outstanding: live.filter((p) => p.status === "due" || p.status === "awaiting_client").reduce((a, p) => a + p.amount_ngn, 0),
    refunded,
    refundsOpen: refunds.filter((r) => r.status === "pending_approval" || r.status === "approved").reduce((a, r) => a + r.amount_ngn, 0),
    supplierPaid,
    supplierOwed: passActual - supplierPaid,
    settled,
    clientBalance,
    estimatedMargin: fee,
    fxBuffer: Math.round(fxSpread),
    // Savings owed back to the client are never counted as profit.
    realizedMargin: settled ? Math.round(net - Math.max(0, clientBalance ?? 0)) : null,
  };
}
