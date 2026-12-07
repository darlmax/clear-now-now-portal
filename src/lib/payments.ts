import "server-only";
import { audit } from "./audit";
import { db, nowIso, uid } from "./db";
import { notifyCustomer, notifyStaff } from "./notify";
import { verifyPayment } from "./paystack";
import type { Payment } from "./types";

/**
 * Marks a bill paid, once. The update only succeeds while the bill is still unpaid, so a
 * duplicate webhook, a browser return and a staff confirmation can never pay it twice.
 * Returns false if the bill was not payable any more.
 */
export async function markPaid(p: Payment, method: NonNullable<Payment["method"]>, reference?: string) {
  const changed = await db.update("payments", { id: p.id, status: "due" }, { status: "paid", paid_at: nowIso(), method, reference: reference ?? p.reference });
  if (!changed) return false;
  await audit(null, "payment.paid", "payment", p.id, { shipmentId: p.shipment_id, before: { status: "due" }, after: { status: "paid", method, amount_ngn: p.amount_ngn, reference: reference ?? p.reference } });
  const s = await db.get("shipments", { id: p.shipment_id });
  if (!s) return true;
  await db.update("shipments", { id: s.id }, { updated_at: nowIso() });
  await notifyCustomer(s.user_id, "Payment received", `We received your payment of ₦${Math.round(p.amount_ngn).toLocaleString()} for ${p.label} on ${s.ref}. Thank you. Your receipt is in your portal.`, `/shipments/${s.id}`);
  await notifyStaff(`Payment received on ${s.ref}`, `Payment ${p.pay_stage} (${p.label}), ₦${Math.round(p.amount_ngn).toLocaleString()}, paid by ${method}.`, `/admin/shipments/${s.id}`);
  return true;
}

export async function logPaymentEvent(e: { provider: string; event: string; reference: string; amount_kobo?: number; currency?: string; result: string }) {
  await db.insert("payment_events", { id: uid(), provider: e.provider, event: e.event.slice(0, 64), reference: e.reference.slice(0, 64), amount_kobo: e.amount_kobo ?? 0, currency: e.currency ?? "", result: e.result.slice(0, 250), created_at: nowIso() });
}

/**
 * Confirms a Paystack reference with Paystack's own API (status, amount, currency and our
 * reference), then marks the bill paid. Safe to call any number of times for the same reference.
 */
export async function settleByReference(reference: string, source: string) {
  const p = await db.get("payments", { reference });
  if (!p) {
    await logPaymentEvent({ provider: "paystack", event: source, reference, result: "unknown reference" });
    return null;
  }
  if (p.status === "paid") {
    await logPaymentEvent({ provider: "paystack", event: source, reference, result: "duplicate: already paid" });
    return p;
  }
  if (p.status !== "due") {
    await logPaymentEvent({ provider: "paystack", event: source, reference, result: `bill not payable (${p.status})` });
    return null;
  }
  const v = await verifyPayment(reference);
  const want = Math.round(p.amount_ngn * 100);
  if (!v.ok || v.reference !== reference || v.currency !== "NGN" || v.amountKobo !== want) {
    await logPaymentEvent({ provider: "paystack", event: source, reference, amount_kobo: v.amountKobo, currency: v.currency, result: `rejected: status ${v.status}, amount ${v.amountKobo} (want ${want}), currency ${v.currency}` });
    if (v.ok && v.amountKobo !== want) await notifyStaff("Paystack amount mismatch", `Reference ${reference} was paid ${v.amountKobo / 100} NGN but the bill is ${p.amount_ngn}. Check it in Paystack.`, `/admin/shipments/${p.shipment_id}`, "approvals.finance");
    return null;
  }
  const ok = await markPaid(p, "paystack");
  await logPaymentEvent({ provider: "paystack", event: source, reference, amount_kobo: v.amountKobo, currency: v.currency, result: ok ? "paid" : "duplicate: already paid" });
  return p;
}
