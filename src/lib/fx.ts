import "server-only";
import { db } from "./db";

const FEED = "https://open.er-api.com/v6/latest/USD";

/**
 * Daily US$ to naira rate. Nigeria Customs publishes its own rate (set through the CBN)
 * with no public feed, so this market rate is a close reference, not the PAAR rate.
 * `apply` writes it into the quote's exchange rate as well.
 */
export async function updateFxFromFeed(apply: boolean): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(FEED, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const j = await res.json();
    const rate = Number(j?.rates?.NGN);
    if (!res.ok || !(rate > 100)) return { ok: false, message: "The exchange-rate feed didn't answer. Try again later or type the rate in." };
    const rounded = Math.round(rate * 100) / 100;
    await db.update("rate_settings", { key: "fx_feed_rate" }, { value: rounded });
    if (apply) await db.update("rate_settings", { key: "fx_rate" }, { value: rounded });
    return { ok: true, message: `Today's market rate is ₦${rounded.toLocaleString()} per US$${apply ? ", and new quotes now use it" : ""}.` };
  } catch (e) {
    return { ok: false, message: `The exchange-rate feed failed: ${(e as Error).message}` };
  }
}
