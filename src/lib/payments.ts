import "server-only";
import { db, nowIso } from "./db";
import { notifyCustomer } from "./notify";
import { verifyPayment } from "./paystack";

/** Confirms a Paystack reference with Paystack itself, then marks the bill paid. */
export async function settleByReference(reference: string) {
  const p = await db.get("payments", { reference });
  if (!p) return null;
  if (p.status === "paid") return p;
  const v = await verifyPayment(reference);
  if (!v.ok || v.amountKobo < Math.round(p.amount_ngn * 100)) return null;
  await db.update("payments", { id: p.id }, { status: "paid", paid_at: nowIso() });
  const s = await db.get("shipments", { id: p.shipment_id });
  if (s) await notifyCustomer(s.user_id, "Payment received", `We received your payment for ${p.label} on ${s.ref}. Thank you.`, `/shipments/${s.id}`);
  return p;
}
