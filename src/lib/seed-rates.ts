import type { DeliveryZone, FreightLane, RateSetting, ReferenceValue, TowingZone } from "./types";

/**
 * Starting rate tables. Every figure here is a PLACEHOLDER from blueprint v1.1
 * (mid-range planning numbers). Replace them from the admin panel with written
 * rate cards and the licensed agent's confirmed rates before quoting a client.
 */
const S: [string, string, number, string, boolean][] = [
  ["duty_pct", "Import duty", 20, "% of CIF", true],
  ["vat_pct", "VAT", 7.5, "% of value plus charges", true],
  ["levy_used_pct", "Vehicle levy (NAC), used car", 5, "% of CIF", true],
  ["levy_new_pct", "Vehicle levy (NAC), new car", 10, "% of CIF", true],
  ["surcharge_pct_of_duty", "Surcharge", 7, "% of duty", true],
  ["processing_pct", "Processing charge", 1, "% of CIF", true],
  ["ecowas_pct", "ECOWAS levy (ETLS)", 0.5, "% of CIF", true],
  ["green_tax_pct", "Green tax, engines at or above threshold", 4, "% of CIF", true],
  ["green_tax_cc_threshold", "Green tax engine threshold", 2000, "cc", true],
  ["max_age_years", "Age limit from date of manufacture", 12, "years", true],
  ["export_filing_usd", "US export filing (EEI, ITN, title, port receiving)", 250, "US$", false],
  ["non_runner_usd", "Towing surcharge for non-runners and unknown condition", 150, "US$", false],
  ["accident_usd", "Towing and handling surcharge, accident-damaged", 250, "US$", false],
  ["insurance_pct", "Marine insurance", 1.25, "% of price + freight", false],
  ["insurance_min_usd", "Marine insurance minimum", 100, "US$", false],
  ["port_roro_ngn", "Port, terminal and line charges, RoRo", 400000, "₦", true],
  ["port_container_ngn", "Port, terminal and line charges, container", 450000, "₦", true],
  ["agent_fee_ngn", "Licensed agent and exam handling", 450000, "₦", true],
  ["fee_full_ngn", "Our fee, full service (price to be set)", 400000, "₦", false],
  ["fee_ship_only_ngn", "Our fee, ship only (price to be set)", 250000, "₦", false],
  ["fee_ship_support_ngn", "Our fee, ship plus support (price to be set)", 300000, "₦", false],
  ["fee_clear_only_ngn", "Our fee, clearing only (price to be set)", 250000, "₦", false],
  ["fee_clear_deliver_ngn", "Our fee, clearing and delivery (price to be set)", 300000, "₦", false],
  ["clear_default_freight_usd", "Clearing only: freight assumed until the bill of lading is checked", 1200, "US$", false],
  ["fee_upfront_pct", "Part of our fee billed with payment 1 (the rest before delivery or release)", 50, "%", false],
  ["quote_valid_days", "Days a quote is held", 7, "days", false],
  ["range_low_pct", "Likely range, low side", 7, "% of estimated lines", false],
  ["contingency_pct", "Likely range, high side (contingency)", 10, "% of estimated lines", false],
  ["bill_due_days", "Days to pay each bill", 3, "days", false],
  ["reprice_threshold_pct", "Stage 3: client must re-accept if the total moves more than", 5, "%", false],
  ["fx_auto_propose", "Each morning, propose the market rate as the supplier rate for approval (1 = yes, 0 = no)", 0, "", false],
  ["doc_reminder_days", "Remind clients of missing documents every", 2, "days", false],
];
export const seedSettings = (): RateSetting[] =>
  S.map(([key, label, value, unit, verify], i) => ({
    key, label, value, unit, verify, sort: i,
    source: "Blueprint v1.1 placeholder", effective_date: null, evidence_path: null, verified_by: null, verified_at: null,
  }));

/** Settings from v1 that the three separate exchange rates replace. */
export const RETIRED_SETTINGS = ["fx_rate", "fx_auto_update", "fx_feed_rate"];
/** v1's single exchange rate, used to start all three rates on an upgraded database. */
export const PLACEHOLDER_FX = 1356.69;

const SUP = (currency: string) => ({ supplier: "", currency, valid_until: null, exclusions: "", verified_at: null });

const ZONES: [string, number, number, string, number][] = [
  ["New England, New York, New Jersey", 10, 149, "Newark, NJ", 300],
  ["Pennsylvania, Delaware", 150, 199, "Baltimore, MD", 350],
  ["DC, Maryland, Virginia, West Virginia", 200, 269, "Baltimore, MD", 300],
  ["North and South Carolina", 270, 299, "Savannah, GA", 350],
  ["Georgia", 300, 319, "Savannah, GA", 250],
  ["Florida", 320, 349, "Jacksonville, FL", 300],
  ["Alabama, Tennessee, Mississippi", 350, 399, "Savannah, GA", 450],
  ["Kentucky, Ohio, Indiana, Michigan", 400, 499, "Baltimore, MD", 550],
  ["Upper Midwest and Montana", 500, 599, "Baltimore, MD", 750],
  ["Illinois, Missouri, Kansas, Nebraska", 600, 699, "Houston, TX", 650],
  ["Texas, Louisiana, Arkansas, Oklahoma", 700, 799, "Houston, TX", 350],
  ["Mountain states", 800, 899, "Houston, TX", 900],
  ["West Coast, Alaska, Hawaii", 900, 999, "Houston, TX", 1200],
];
export const seedTowing = (): TowingZone[] =>
  ZONES.map(([label, zip_from, zip_to, us_port, usd], i) => ({ id: `tz-${i + 1}`, label, zip_from, zip_to, us_port, usd, ...SUP("USD") }));

const PORTS: [string, number][] = [
  ["Houston, TX", 0],
  ["Baltimore, MD", -50],
  ["Newark, NJ", 0],
  ["Savannah, GA", -25],
  ["Jacksonville, FL", 25],
];
const BASE = { roro: { sedan: 1000, suv: 1250, pickup: 1450 }, container: { sedan: 1200, suv: 1500, pickup: 1800 } } as const;
export const seedFreight = (): FreightLane[] =>
  PORTS.flatMap(([us_port, adj], pi) =>
    (["roro", "container"] as const).flatMap((method) =>
      (["sedan", "suv", "pickup"] as const).map((size_class) => ({
        id: `fl-${pi}-${method}-${size_class}`,
        us_port,
        method,
        size_class,
        usd: BASE[method][size_class] + adj,
        ...SUP("USD"),
      })),
    ),
  );

export const seedDelivery = (): DeliveryZone[] => [
  { id: "dz-island", name: "Lagos Island, Lekki, Ajah, VI", ngn: 100000, sort: 1, ...SUP("NGN") },
  { id: "dz-mainland", name: "Lagos Mainland (Ikeja, Surulere, Yaba)", ngn: 80000, sort: 2, ...SUP("NGN") },
  { id: "dz-outer", name: "Outer Lagos (Ikorodu, Badagry, Epe)", ngn: 120000, sort: 3, ...SUP("NGN") },
  { id: "dz-ogun", name: "Ogun State (Ota, Abeokuta)", ngn: 150000, sort: 4, ...SUP("NGN") },
  { id: "dz-port", name: "Collect at the port", ngn: 0, sort: 9, ...SUP("NGN") },
];

const REFS: [string, string, number, number, number][] = [
  ["Toyota", "Corolla", 2014, 2018, 6000],
  ["Toyota", "Corolla", 2019, 2026, 11000],
  ["Toyota", "Camry", 2014, 2018, 8000],
  ["Toyota", "Camry", 2019, 2026, 15000],
  ["Toyota", "RAV4", 2014, 2026, 13000],
  ["Toyota", "Highlander", 2014, 2026, 16000],
  ["Toyota", "Sienna", 2014, 2026, 14000],
  ["Honda", "Accord", 2014, 2026, 10000],
  ["Honda", "Civic", 2014, 2026, 8500],
  ["Honda", "CR-V", 2014, 2026, 11000],
  ["Lexus", "RX", 2014, 2026, 18000],
  ["Lexus", "ES", 2014, 2026, 15000],
  ["Mercedes-Benz", "C", 2014, 2026, 14000],
  ["Ford", "Explorer", 2014, 2026, 13000],
];
export const seedRefs = (): ReferenceValue[] =>
  REFS.map(([make, model, year_from, year_to, usd], i) => ({ id: `rv-${i + 1}`, make, model, year_from, year_to, usd }));
