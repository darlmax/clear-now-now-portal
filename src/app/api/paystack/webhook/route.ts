import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { PAYSTACK_SECRET_KEY } from "@/lib/config";
import { logPaymentEvent, settleByReference } from "@/lib/payments";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Paystack webhook. Set its URL in Paystack: Settings → API Keys & Webhooks.
 * 1. The x-paystack-signature header must be the HMAC-SHA512 of the body with our secret key.
 * 2. A payment is only marked paid after Paystack's own API confirms status, amount, currency
 *    and reference (settleByReference), so even a valid-looking call can't fake a payment.
 * 3. Processing is idempotent: repeats of the same event are logged and ignored.
 */
export async function POST(req: Request) {
  if (!PAYSTACK_SECRET_KEY) return new NextResponse("payments not set up", { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature") ?? "";
  const expected = createHmac("sha512", PAYSTACK_SECRET_KEY).update(raw).digest("hex");
  if (!sig || !same(sig, expected)) {
    await logPaymentEvent({ provider: "paystack", event: "webhook", reference: "", result: "rejected: bad signature" });
    return new NextResponse("bad signature", { status: 401 });
  }
  let event: { event?: string; data?: { reference?: string; amount?: number; currency?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new NextResponse("bad body", { status: 400 });
  }
  const ref = event.data?.reference ?? "";
  if (event.event === "charge.success" && ref) await settleByReference(ref, "webhook charge.success");
  else await logPaymentEvent({ provider: "paystack", event: `webhook ${event.event ?? "?"}`, reference: ref, amount_kobo: event.data?.amount, currency: event.data?.currency, result: "noted" });
  return NextResponse.json({ received: true });
}
