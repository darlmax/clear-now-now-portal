/**
 * Currencies the business deals in. Clients always pay in naira (Paystack), but a charge priced
 * abroad keeps its own currency on screen, next to the naira it converts to at our rate.
 * Add a currency here (and its daily rate appears in Staff > Rates & FX).
 */
import type { QuoteLine } from "./types";

export const CURRENCIES = {
  NGN: { symbol: "₦", name: "Naira", locale: "en-NG" },
  USD: { symbol: "$", name: "US dollar", locale: "en-US" },
  EUR: { symbol: "€", name: "Euro", locale: "en-IE" },
  GBP: { symbol: "£", name: "British pound", locale: "en-GB" },
  CNY: { symbol: "¥", name: "Chinese yuan", locale: "zh-CN" },
  AED: { symbol: "AED ", name: "UAE dirham", locale: "en-AE" },
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
/** Foreign currencies with their own daily customer rate (US$ has the full set of three rates). */
export const EXTRA_CURRENCIES = ["EUR", "GBP", "CNY", "AED"] as const;
export type ExtraCurrency = (typeof EXTRA_CURRENCIES)[number];

const isCode = (c: unknown): c is CurrencyCode => typeof c === "string" && c in CURRENCIES;

/** "$1,850", "₦2,512,300", "€900". Whole units unless the amount has cents. */
export function money(n: number, cur: string = "NGN") {
  const c = isCode(cur) ? CURRENCIES[cur] : CURRENCIES.NGN;
  const v = Number(n) || 0;
  const cents = Math.abs(v - Math.round(v)) > 0.004;
  const s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  return `${v < 0 ? "−" : ""}${c.symbol}${s}`;
}

/** The currency a line was priced in, if not naira: its own amount, and the rate that turned it into naira. */
export function foreignOf(l: Pick<QuoteLine, "ngn" | "usd" | "cur" | "amt">, usdRate?: number): { cur: CurrencyCode; amt: number; rate: number } | null {
  const cur = l.cur && isCode(l.cur) && l.cur !== "NGN" ? l.cur : l.usd != null ? "USD" : null;
  const amt = l.cur && l.cur !== "NGN" ? l.amt : l.usd;
  if (!cur || amt == null || !(amt > 0)) return null;
  return { cur, amt, rate: cur === "USD" && usdRate ? usdRate : l.ngn / amt };
}

/** Totals of the foreign-priced lines, per currency, e.g. [{cur:"USD", amt:2650, ngn:3598700}]. */
export function foreignTotals(lines: Pick<QuoteLine, "ngn" | "usd" | "cur" | "amt">[], usdRate?: number) {
  const m = new Map<CurrencyCode, { amt: number; ngn: number }>();
  for (const l of lines) {
    const f = foreignOf(l);
    if (!f) continue;
    const t = m.get(f.cur) ?? { amt: 0, ngn: 0 };
    t.amt += f.amt;
    t.ngn += l.ngn;
    m.set(f.cur, t);
  }
  return [...m.entries()].map(([cur, t]) => ({ cur, amt: Math.round(t.amt * 100) / 100, ngn: t.ngn, rate: cur === "USD" && usdRate ? usdRate : t.amt ? t.ngn / t.amt : 0 }));
}

/** "₦1,358 per $1" */
export const rateText = (rate: number, cur: string = "USD") => `${money(Math.round(rate * 100) / 100, "NGN")} per ${money(1, cur)}`;
