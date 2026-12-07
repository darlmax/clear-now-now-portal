// Checks the quote engine against the worked example in blueprint v1.1, page 10,
// plus the pre-launch report rules (manufacture date, manual review, clearing-only, indicative).
import { billFromQuote, computeQuote, type RateBook } from "../src/lib/quote";
import { PLACEHOLDER_FX, seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "../src/lib/seed-rates";
import type { QuoteInput } from "../src/lib/types";

const ok = { rate: PLACEHOLDER_FX, verified: true, expired: false, source: "test" };
const book: RateBook = {
  settings: Object.fromEntries(seedSettings().map((s) => [s.key, s.value])),
  fx: { customs: ok, supplier: ok, customer: ok },
  freight: seedFreight().map((f) => ({ ...f, valid_until: "2027-12-31", verified_at: "2026-12-01" })),
  towing: seedTowing().map((f) => ({ ...f, valid_until: "2027-12-31", verified_at: "2026-12-01" })),
  delivery: seedDelivery().map((f) => ({ ...f, valid_until: "2027-12-31", verified_at: "2026-12-01" })),
  refs: seedRefs(),
  unverified: [],
};
const base: QuoteInput = {
  vin: "", make: "Toyota", model: "Corolla", year: 2018, manufacture_year: 2017, manufacture_month: 11, engine_cc: 1800, fuel: "petrol", size_class: "sedan",
  left_hand_drive: true, condition: "runs", title_status: "clean", clean_title: true, runs: true, price_paid_usd: 6700, pickup_zip: "75201",
  service: "full", method: "container", delivery_zone_id: "dz-island", delivery_address: "",
  arrival_status: "", arrival_date: "", bl_number: "", shipping_line: "", terminal: "", freight_paid_usd: 0, insurance_paid_usd: 0,
};
const day = new Date("2026-12-03");
const expect = (name: string, got: number | boolean, want: number | boolean, tol = 2) => {
  const bad = typeof want === "boolean" ? got !== want : Math.abs(Number(got) - want) > tol;
  if (bad) { console.error(`FAIL ${name}: got ${got}, want ${want}`); process.exitCode = 1; }
  else console.log(`ok   ${name}`);
};

const r = computeQuote(base, book, day);
if (!r.ok) throw new Error(r.reasons.join("; "));
for (const l of r.lines) console.log(l.key.padEnd(15), String(l.ngn).padStart(10));
console.log("total", r.total_ngn, "low", r.low_ngn, "high", r.high_ngn);
expect("duty, levies, VAT (page 12)", r.lines.find((l) => l.key === "duty")!.ngn, 4069256);
expect("total ≈ ₦8.05m", Math.round(r.total_ngn / 10000), 805, 1);
expect("verified rates → not indicative", r.indicative, false);
expect("clean car → no manual review", r.review.length, 0, 0);

const rhd = computeQuote({ ...base, year: 2010, manufacture_year: 2009, left_hand_drive: false, service: "full", method: "roro" }, book, day);
expect("refuses RHD + too old", rhd.ok ? 0 : rhd.reasons.length, 2, 0);

// Age counts from the manufacture date, not the model year.
const maxAge = book.settings.max_age_years ?? 12;
const edge = computeQuote({ ...base, year: day.getFullYear() - maxAge + 1, manufacture_year: day.getFullYear() - maxAge - 1, manufacture_month: 1 }, book, day);
expect("model year inside limit but manufactured too early → refused", edge.ok, false);

const salvage = computeQuote({ ...base, title_status: "salvage", condition: "accident" }, book, day);
expect("salvage + accident → manual review", salvage.ok && salvage.review.length >= 2, true);

const unverified = computeQuote(base, { ...book, fx: { ...book.fx!, customs: { ...ok, verified: false } } }, day);
expect("unverified customs FX → indicative", unverified.ok && unverified.indicative, true);

const clear = computeQuote({ ...base, service: "clear_only", pickup_zip: "", arrival_status: "at_sea", bl_number: "GRIM1", freight_paid_usd: 1200, insurance_paid_usd: 100 }, book, day);
if (!clear.ok) throw new Error(clear.reasons.join("; "));
expect("clear only: no towing or freight lines", clear.lines.some((l) => ["towing", "freight", "export_filing"].includes(l.key)), false);
expect("clear only: no delivery line", clear.lines.some((l) => l.group === "delivery"), false);
const cd = computeQuote({ ...base, service: "clear_deliver", pickup_zip: "", arrival_status: "at_sea", freight_paid_usd: 1200 }, book, day);
expect("clear + deliver: has delivery", cd.ok && cd.lines.some((l) => l.group === "delivery"), true);
const noFreight = computeQuote({ ...base, service: "clear_only", pickup_zip: "", arrival_status: "at_sea" }, book, day);
expect("clear only without freight paid → review or indicative", noFreight.ok && (noFreight.indicative || noFreight.review.length > 0), true);

// Owner-set fee split (Rates & FX > "Part of our fee billed with payment 1").
const split = computeQuote(base, { ...book, settings: { ...book.settings, fee_upfront_pct: 30 } }, day);
if (split.ok) {
  const fee = split.lines.find((l) => l.key === "our_fee")!;
  const pay1Third = split.lines.filter((l) => l.pay === 1).reduce((a, l) => a + l.ngn, 0);
  expect("fee split 30%: payment 1 carries 30% of the fee", billFromQuote(split.lines, 1, "full") - pay1Third, Math.round(fee.ngn * 0.3), 1);
  expect("fee split 30%: payment 4 carries the other 70%", billFromQuote(split.lines, 4, "full") - split.lines.filter((l) => l.pay === 4).reduce((a, l) => a + l.ngn, 0), fee.ngn - Math.round(fee.ngn * 0.3), 1);
}
