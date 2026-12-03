import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { PAYSTACK_SECRET_KEY } from "@/lib/config";
import { settleByReference } from "@/lib/payments";

/** Paystack webhook (set it in the Paystack dashboard). Signed with your secret key. */
export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature") ?? "";
  const expected = createHmac("sha512", PAYSTACK_SECRET_KEY).update(raw).digest("hex");
  if (!PAYSTACK_SECRET_KEY || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected)))
    return new NextResponse("bad signature", { status: 401 });
  const event = JSON.parse(raw);
  if (event.event === "charge.success") await settleByReference(event.data.reference);
  return NextResponse.json({ received: true });
}
