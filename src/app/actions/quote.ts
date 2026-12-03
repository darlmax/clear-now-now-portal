"use server";
import { getUser } from "@/lib/auth";
import { getRateBook, saveQuote } from "@/lib/portal";
import { computeQuote } from "@/lib/quote";
import type { QuoteInput, QuoteResult } from "@/lib/types";

function clean(i: QuoteInput): QuoteInput {
  return {
    vin: String(i.vin ?? "").trim().toUpperCase().slice(0, 17),
    make: String(i.make ?? "").trim().slice(0, 40),
    model: String(i.model ?? "").trim().slice(0, 60),
    year: Number(i.year) || 0,
    engine_cc: Number(i.engine_cc) || 0,
    fuel: (["petrol", "diesel", "hybrid", "electric"] as const).includes(i.fuel) ? i.fuel : "petrol",
    size_class: (["sedan", "suv", "pickup"] as const).includes(i.size_class) ? i.size_class : "sedan",
    left_hand_drive: Boolean(i.left_hand_drive),
    clean_title: Boolean(i.clean_title),
    runs: Boolean(i.runs),
    price_paid_usd: Math.max(0, Number(i.price_paid_usd) || 0),
    pickup_zip: String(i.pickup_zip ?? "").trim().slice(0, 5),
    service: (["full", "ship_only", "ship_support"] as const).includes(i.service) ? i.service : "full",
    method: i.method === "roro" ? "roro" : "container",
    delivery_zone_id: String(i.delivery_zone_id ?? ""),
    delivery_address: String(i.delivery_address ?? "").trim().slice(0, 200),
  };
}

export async function quoteAction(raw: QuoteInput): Promise<QuoteResult> {
  const input = clean(raw);
  if (!input.make || !input.model) return { ok: false, reasons: ["Enter the make and model, or look up the VIN."] };
  return computeQuote(input, await getRateBook());
}

export async function saveQuoteAction(raw: QuoteInput): Promise<{ ref?: string; error?: string }> {
  const input = clean(raw);
  const result = computeQuote(input, await getRateBook());
  if (!result.ok) return { error: result.reasons.join(" ") };
  const user = await getUser();
  const q = await saveQuote(input, result, user?.id ?? null);
  return { ref: q.ref };
}
