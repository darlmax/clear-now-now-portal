import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { PAYSTACK_SECRET_KEY } from "@/lib/config";
import { settleByReference } from "@/lib/payments";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Paystack webhook. Set its URL in Paystack: Settings → API Keys & Webhooks.
 * A payment is only marked paid after we ask Paystack's own API about the reference
 * (settleByReference), so a forged call can't mark anything paid. The signature check
 * below just turns away noise early.
 */
export async function POST(req: Request) {
  if (!PAYSTACK_SECRET_KEY) return new NextResponse("payments not set up", { status: 503 });
  const raw = await req.text();
  const legacy = req.headers.get("x-paystack-signature") ?? "";
  const modern = req.headers.get("paystack-signature") ?? "";
  const expected = createHmac("sha512", PAYSTACK_SECRET_KEY).update(raw).digest("hex");
  if (!(legacy && same(legacy, expected)) && !modern) return new NextResponse("bad signature", { status: 401 });
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new NextResponse("bad body", { status: 400 });
  }
  if (event.event === "charge.success" && event.data?.reference) await settleByReference(event.data.reference);
  return NextResponse.json({ received: true });
}
