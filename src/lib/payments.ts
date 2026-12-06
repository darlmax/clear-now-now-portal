import "server-only";
import { db, nowIso } from "./db";
import { notifyCustomer, notifyStaff } from "./notify";
import { verifyPayment } from "./paystack";
import type { Payment } from "./types";

/** Marks a bill paid and tells the client and the team. */
export async function markPaid(p: Payment, method: NonNullable<Payment["method"]>, reference?: string) {
  await db.update("payments", { id: p.id }, { status: "paid", paid_at: nowIso(), method, reference: reference ?? p.reference });
  const s = await db.get("shipments", { id: p.shipment_id });
  if (!s) return;
  await db.update("shipments", { id: s.id }, { updated_at: nowIso() });
  await notifyCustomer(s.user_id, "Payment received", `We received your payment of ₦${Math.round(p.amount_ngn).toLocaleString()} for ${p.label} on ${s.ref}. Thank you.`, `/shipments/${s.id}`);
  await notifyStaff(`Payment received on ${s.ref}`, `Payment ${p.pay_stage} (${p.label}), ₦${Math.round(p.amount_ngn).toLocaleString()}, paid by ${method}.`, `/admin/shipments/${s.id}`);
}

/** Confirms a Paystack reference with Paystack itself, then marks the bill paid. */
export async function settleByReference(reference: string) {
  const p = await db.get("payments", { reference });
  if (!p) return null;
  if (p.status === "paid") return p;
  const v = await verifyPayment(reference);
  if (!v.ok || v.amountKobo < Math.round(p.amount_ngn * 100)) return null;
  // Re-read so a webhook and the browser return can't both send receipts.
  const again = await db.get("payments", { id: p.id });
  if (again?.status === "paid") return again;
  await markPaid(p, "paystack");
  return p;
}
