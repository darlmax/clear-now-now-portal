// Checks the quote engine against the worked example in blueprint v1.1, page 10.
import { computeQuote } from "../src/lib/quote";
import { seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "../src/lib/seed-rates";

const book = {
  settings: Object.fromEntries(seedSettings().map((s) => [s.key, s.value])),
  freight: seedFreight(),
  towing: seedTowing(),
  delivery: seedDelivery(),
  refs: seedRefs(),
};
const r = computeQuote(
  {
    vin: "", make: "Toyota", model: "Corolla", year: 2018, engine_cc: 1800, fuel: "petrol", size_class: "sedan",
    left_hand_drive: true, clean_title: true, runs: true, price_paid_usd: 6700, pickup_zip: "75201",
    service: "full", method: "container", delivery_zone_id: "dz-island", delivery_address: "",
  },
  book,
  new Date("2026-12-03"),
);
if (!r.ok) throw new Error(r.reasons.join("; "));
for (const l of r.lines) console.log(l.key.padEnd(15), String(l.ngn).padStart(10));
console.log("total", r.total_ngn, "low", r.low_ngn, "high", r.high_ngn);
const duty = r.lines.find((l) => l.key === "duty")!.ngn;
const expect = (name: string, got: number, want: number, tol = 2) => {
  if (Math.abs(got - want) > tol) { console.error(`FAIL ${name}: got ${got}, want ${want}`); process.exitCode = 1; }
  else console.log(`ok   ${name}`);
};
expect("duty, levies, VAT (page 12)", duty, 4069256);
expect("total ≈ ₦8.05m", Math.round(r.total_ngn / 10000), 805, 1);
expect("low ≈ ₦7.7m", Math.round(r.low_ngn / 100000), 77, 0);
expect("high ≈ ₦8.6m", Math.round(r.high_ngn / 100000), 86, 0);

const rhd = computeQuote({ make: "Toyota", model: "Corolla", year: 2010, left_hand_drive: false, clean_title: true, price_paid_usd: 5000, pickup_zip: "75201", service: "full", method: "roro", delivery_zone_id: "dz-island", engine_cc: 1800, fuel: "petrol", size_class: "sedan", runs: true, vin: "", delivery_address: "" }, book, new Date("2026-12-03"));
expect("refuses RHD + too old (no price)", rhd.ok ? 0 : rhd.reasons.length, 2, 0);
