import { NextResponse } from "next/server";
import { settleByReference } from "@/lib/payments";

/** Paystack sends the customer back here after checkout. */
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get("reference") ?? "";
  const p = ref ? await settleByReference(ref, "browser return") : null;
  const to = p ? `/shipments/${p.shipment_id}?paid=1` : "/dashboard?payment=failed";
  return NextResponse.redirect(new URL(`${process.env.NEXT_PUBLIC_BASE_PATH || ""}${to}`, req.url));
}
