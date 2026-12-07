import "server-only";
import { PAYSTACK_SECRET_KEY } from "./config";

/** Paystack amounts are in kobo. Docs: https://paystack.com/docs/api/transaction/ */
export async function initializePayment(p: { email: string; amountNgn: number; reference: string; callbackUrl: string; metadata: object }) {
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: p.email,
      amount: Math.round(p.amountNgn * 100),
      currency: "NGN",
      reference: p.reference,
      callback_url: p.callbackUrl,
      channels: ["card", "bank", "ussd", "bank_transfer"],
      metadata: p.metadata,
    }),
  });
  const json = await res.json();
  if (!json.status) throw new Error(json.message || "Paystack error");
  return json.data.authorization_url as string;
}

export async function verifyPayment(reference: string) {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` },
    cache: "no-store",
  });
  const json = await res.json();
  return {
    ok: Boolean(json.status && json.data?.status === "success"),
    status: String(json.data?.status ?? "unknown"),
    reference: String(json.data?.reference ?? ""),
    currency: String(json.data?.currency ?? ""),
    amountKobo: Number(json.data?.amount ?? 0),
  };
}
