import type {
  DeliveryZone,
  FreightLane,
  UsdFxKind,
  QuoteInput,
  QuoteLine,
  QuoteResult,
  ReferenceValue,
  Service,
  TowingZone,
} from "./types";

/** What the quote needs to know about each exchange rate. */
export type FxState = { rate: number; verified: boolean; expired: boolean; source: string };

export type RateBook = {
  settings: Record<string, number>;
  /** Setting keys that need the agent / finance to confirm and are not yet verified. */
  unverified?: string[];
  fx?: Record<UsdFxKind, FxState>;
  freight: FreightLane[];
  towing: TowingZone[];
  delivery: DeliveryZone[];
  refs: ReferenceValue[];
};

const r = (n: number) => Math.round(n);
const isClear = (s: Service) => s === "clear_only" || s === "clear_deliver";
const delivers = (s: Service) => s === "full" || s === "clear_deliver";
const dutyIncluded = (s: Service) => s === "full" || isClear(s);

/** Quotes hold for the set days, or until the carrier rate expires if that is sooner (at least 1 day). */
export function heldDays(days: number, validUntil: string | null, now: Date) {
  if (!validUntil) return days;
  const left = Math.floor((new Date(`${validUntil}T23:59:59Z`).getTime() - now.getTime()) / 86_400_000);
  return Math.max(1, Math.min(days, left));
}

export function findTowingZone(towing: TowingZone[], zip: string) {
  const p = parseInt(zip.trim().slice(0, 3), 10);
  if (!/^\d{5}$/.test(zip.trim()) || Number.isNaN(p)) return null;
  return towing.find((z) => p >= z.zip_from && p <= z.zip_to) ?? null;
}

export function referenceValue(refs: ReferenceValue[], make: string, model: string, year: number) {
  const m = make.trim().toLowerCase();
  const mo = model.trim().toLowerCase();
  return (
    refs.find(
      (x) =>
        x.make.toLowerCase() === m &&
        (mo.startsWith(x.model.toLowerCase()) || x.model.toLowerCase() === mo) &&
        year >= x.year_from &&
        year <= x.year_to,
    ) ?? null
  );
}

/** Statutory charges using the blueprint page 12 formula. All inputs in naira. Agent to verify every rate. */
export function dutyBreakdown(cifNgn: number, s: Record<string, number>, engineCc: number, fuel: string, isNew: boolean) {
  const duty = cifNgn * (s.duty_pct / 100);
  const surcharge = duty * (s.surcharge_pct_of_duty / 100);
  const ecowas = cifNgn * (s.ecowas_pct / 100);
  const levy = cifNgn * ((isNew ? s.levy_new_pct : s.levy_used_pct) / 100);
  const processing = cifNgn * (s.processing_pct / 100);
  const green =
    fuel === "electric" || engineCc < (s.green_tax_cc_threshold ?? 2000) ? 0 : cifNgn * (s.green_tax_pct / 100);
  const vat = (cifNgn + duty + surcharge + ecowas + levy + processing + green) * (s.vat_pct / 100);
  const parts = { duty, vat, levy, surcharge, processing, ecowas, green };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { parts, total };
}

/** Small stable hash of the rates a quote used, so a saved quote names its rate version. */
export function rateVersion(book: RateBook) {
  const src = JSON.stringify([book.settings, book.fx, book.freight.map((f) => [f.us_port, f.method, f.size_class, f.usd]), book.towing.map((t) => [t.zip_from, t.usd]), book.delivery.map((d) => [d.id, d.ngn]), book.refs.map((x) => [x.make, x.model, x.year_from, x.usd])]);
  let h = 0x811c9dc5;
  for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 0x01000193) >>> 0;
  return `R-${h.toString(36).toUpperCase()}`;
}

const DUTY_KEYS = ["duty_pct", "vat_pct", "levy_used_pct", "levy_new_pct", "surcharge_pct_of_duty", "processing_pct", "ecowas_pct", "green_tax_pct", "green_tax_cc_threshold", "max_age_years"];

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const expiredOn = (validUntil: string | null | undefined, now: Date) => !!validUntil && validUntil < ymd(now);

export function computeQuote(input: QuoteInput, book: RateBook, now = new Date()): QuoteResult {
  const s = book.settings;
  const reasons: string[] = [];
  const warnings: string[] = [];
  const review: string[] = [];
  const maxAge = s.max_age_years ?? 12;
  const minYear = now.getFullYear() - maxAge;
  const clear = isClear(input.service);
  const condition = input.condition ?? (input.runs === false ? "non_running" : "runs");
  const title = input.title_status ?? (input.clean_title === false ? "salvage" : "clean");
  const madeYear = input.manufacture_year || input.year;

  /* ---------- Eligibility ---------- */
  if (!input.left_hand_drive) reasons.push("Nigeria only accepts left-hand drive cars. We can't handle a right-hand drive car.");
  if (!madeYear || madeYear < minYear)
    reasons.push(`The car must be made in ${minYear} or later (the ${maxAge}-year age limit, counted from the date of manufacture, not the model year).`);
  if (!(input.price_paid_usd > 0)) reasons.push("Enter the price on the invoice or bill of sale.");

  /* ---------- Manual review (licensed agent checks before commitment) ---------- */
  if (!input.manufacture_year) review.push("Date of manufacture not given: the agent checks it from the door-jamb label.");
  else if (input.year && Math.abs(input.year - input.manufacture_year) > 1) review.push("Model year and date of manufacture are more than a year apart.");
  if (title === "salvage") review.push("Salvage title: the agent confirms it can be cleared and any extra checks.");
  if (title === "rebuilt") review.push("Rebuilt title: the agent confirms it can be cleared.");
  if (title === "pending") review.push("Title pending: we can't ship until the title (or lien letter) is in.");
  if (condition === "accident") review.push("Accident-damaged: the carrier and agent confirm acceptance and charges.");
  if (condition === "unknown") review.push("Condition unknown: priced as a non-runner until inspected.");
  if (!input.engine_cc && input.fuel !== "electric") review.push("Engine size not given: it decides the green tax.");
  if (input.fuel === "electric" || input.fuel === "hybrid") review.push("Electric or hybrid: the agent confirms the duty classification.");

  /* ---------- Where it starts ---------- */
  const zone = clear ? null : findTowingZone(book.towing, input.pickup_zip);
  if (!clear && !zone) reasons.push("Enter a valid 5-digit US ZIP code for pickup.");
  if (clear) {
    if (!input.arrival_status) reasons.push("Tell us whether the car is still at sea or already in Lagos.");
    if (input.arrival_status === "arrived" && !input.arrival_date) reasons.push("Enter the date the car arrived (discharged) in Lagos.");
  }

  const delivery = book.delivery.find((d) => d.id === input.delivery_zone_id);
  if (delivers(input.service) && !delivery) reasons.push("Choose where in Nigeria the car should be delivered.");

  if (reasons.length) return { ok: false, reasons };

  const lane = clear
    ? null
    : (book.freight.find((f) => f.us_port === zone!.us_port && f.method === input.method && f.size_class === input.size_class) ??
      book.freight.find((f) => f.us_port === zone!.us_port && f.method === input.method));
  if (!clear && !lane) return { ok: false, reasons: [`We don't have a ${input.method === "roro" ? "RoRo" : "container"} rate from ${zone!.us_port} yet. Please try the other method or contact us.`] };

  /* ---------- Exchange rates: three separate rates ---------- */
  const fxs = book.fx ?? {
    customs: { rate: s.fx_rate, verified: true, expired: false, source: "" },
    customer: { rate: s.fx_rate, verified: true, expired: false, source: "" },
    supplier: { rate: s.fx_rate, verified: true, expired: false, source: "" },
  };
  const fxC = fxs.customs.rate;
  const fxQ = fxs.customer.rate;
  const used: UsdFxKind[] = clear ? ["customs"] : ["customs", "customer"];
  if (!dutyIncluded(input.service)) used.splice(used.indexOf("customs"), 1);
  for (const k of used) {
    if (fxs[k].expired) warnings.push(`The ${k === "customs" ? "Customs" : "customer quote"} exchange rate has expired.`);
    else if (!fxs[k].verified) warnings.push(`The ${k === "customs" ? "Customs" : "customer quote"} exchange rate is not yet approved.`);
  }

  /* ---------- Lines ---------- */
  const lines: QuoteLine[] = [];
  let freightUsd = 0;
  let insUsd = 0;

  if (!clear) {
    const extraTow = condition === "non_running" || condition === "unknown" ? (s.non_runner_usd ?? 0) : condition === "accident" ? (s.accident_usd ?? s.non_runner_usd ?? 0) : 0;
    const towUsd = zone!.usd + extraTow;
    const filingUsd = s.export_filing_usd;
    freightUsd = lane!.usd;
    insUsd = Math.max(s.insurance_min_usd ?? 0, (input.price_paid_usd + freightUsd) * (s.insurance_pct / 100));
    const conditionNote = condition === "runs" ? "" : condition === "accident" ? ", accident-damaged" : condition === "unknown" ? ", condition unknown (priced as non-runner)" : ", non-runner";
    lines.push(
      { key: "us_towing", label: "US towing to port", group: "shipping", usd: towUsd, ngn: r(towUsd * fxQ), pay: 1, basis: "held", payee: "third_party", detail: `${zone!.label} to ${zone!.us_port}${conditionNote}` },
      { key: "export_filing", label: "Export filing (EEI, ITN, title)", group: "shipping", usd: filingUsd, ngn: r(filingUsd * fxQ), pay: 1, basis: "held", payee: "third_party" },
      { key: "ocean_freight", label: `Ocean freight (${input.method === "roro" ? "RoRo" : "container share"})`, group: "shipping", usd: freightUsd, ngn: r(freightUsd * fxQ), pay: 1, basis: "held", payee: "third_party", detail: `${zone!.us_port} to Lagos${lane!.supplier ? `, ${lane!.supplier}` : ""}` },
      { key: "insurance", label: "Marine insurance", group: "shipping", usd: r(insUsd), ngn: r(insUsd * fxQ), pay: 1, basis: "held", payee: "third_party" },
    );
    if (expiredOn(lane!.valid_until, now)) warnings.push(`The ${zone!.us_port} freight rate expired on ${lane!.valid_until}.`);
    else if (!lane!.verified_at) warnings.push("The ocean freight rate has no written rate card on file yet.");
    if (expiredOn(zone!.valid_until, now)) warnings.push("The US towing rate has expired.");
    else if (!zone!.verified_at) warnings.push("The US towing rate has no written rate card on file yet.");
  } else {
    // Already shipped: CIF uses the freight and insurance actually paid (from the bill of lading / invoice).
    freightUsd = input.freight_paid_usd > 0 ? input.freight_paid_usd : (s.clear_default_freight_usd ?? 1200);
    insUsd = input.insurance_paid_usd > 0 ? input.insurance_paid_usd : Math.max(s.insurance_min_usd ?? 0, (input.price_paid_usd + freightUsd) * (s.insurance_pct / 100));
    if (!(input.freight_paid_usd > 0)) review.push("Freight paid not given: Customs value uses our typical freight until the bill of lading is checked.");
  }

  const ref = referenceValue(book.refs, input.make, input.model, input.year);
  if (!ref) review.push("No Customs reference value on file for this model: the agent confirms the value Customs will use.");
  const customsValueUsd = Math.max(input.price_paid_usd, ref?.usd ?? 0);
  const cifUsd = customsValueUsd + freightUsd + insUsd;

  if (dutyIncluded(input.service)) {
    const isNew = madeYear >= now.getFullYear();
    const d = dutyBreakdown(cifUsd * fxC, s, input.engine_cc, input.fuel, isNew);
    lines.push(
      {
        key: "duty",
        label: "Customs duty, levies and VAT",
        group: "clearing",
        ngn: r(d.total),
        pay: 2,
        basis: "estimate",
        payee: "third_party",
        detail: `Internal estimate on a Customs value of $${customsValueUsd.toLocaleString("en-US")}${ref && ref.usd > input.price_paid_usd ? " (our reference value, higher than the price paid)" : ""} at the Customs rate of ₦${fxC.toLocaleString("en-NG")}/US$. Duty ${r(d.parts.duty).toLocaleString()}, VAT ${r(d.parts.vat).toLocaleString()}, levy ${r(d.parts.levy).toLocaleString()}, surcharge ${r(d.parts.surcharge).toLocaleString()}, processing ${r(d.parts.processing).toLocaleString()}, ECOWAS ${r(d.parts.ecowas).toLocaleString()}${d.parts.green ? `, green tax ${r(d.parts.green).toLocaleString()}` : ""}. Customs sets the final figure on the PAAR.`,
      },
      { key: "port_charges", label: "Port, terminal and line charges", group: "clearing", ngn: r(input.method === "roro" ? s.port_roro_ngn : s.port_container_ngn), pay: 3, basis: "estimate", payee: "third_party" },
      { key: "agent", label: "Licensed agent and examination", group: "clearing", ngn: r(s.agent_fee_ngn), pay: 3, basis: "estimate", payee: "third_party" },
    );
    for (const k of [...DUTY_KEYS, "port_roro_ngn", "port_container_ngn", "agent_fee_ngn"])
      if (book.unverified?.includes(k)) {
        warnings.push("Duty, port or agent rates are not yet confirmed by the licensed agent.");
        break;
      }
    if (clear && input.arrival_status === "arrived" && input.arrival_date) {
      const days = Math.floor((now.getTime() - new Date(input.arrival_date).getTime()) / 86_400_000);
      if (days > 3) review.push(`The car arrived ${days} days ago: terminal storage may already be running and is billed at cost.`);
    }
  }
  if (delivers(input.service)) {
    lines.push({ key: "delivery", label: "Door delivery", group: "delivery", ngn: r(delivery?.ngn ?? 0), pay: 4, basis: "estimate", payee: "third_party", detail: delivery?.name });
    if (delivery && expiredOn(delivery.valid_until, now)) warnings.push("The delivery rate has expired.");
  }

  const feeKey = `fee_${input.service === "ship_support" ? "ship_support" : input.service}_ngn`;
  const fee = r(s[feeKey] ?? s.fee_full_ngn);
  const upPct = Math.min(100, Math.max(0, s.fee_upfront_pct ?? 50));
  lines.push({ key: "our_fee", label: "Clear Now Now fee", group: "fee", ngn: fee, pay: "1+4", basis: "fixed", payee: "company", upfront: r((fee * upPct) / 100) });

  const total = lines.reduce((a, l) => a + l.ngn, 0);
  const variable = lines.filter((l) => l.basis === "estimate").reduce((a, l) => a + l.ngn, 0);
  const uniq = (a: string[]) => Array.from(new Set(a));
  return {
    ok: true,
    lines,
    total_ngn: total,
    low_ngn: r(total - variable * ((s.range_low_pct ?? 0) / 100)),
    high_ngn: r(total + variable * ((s.contingency_pct ?? 0) / 100)),
    fx_rate: clear ? fxC : fxQ,
    fx: { customs: fxC, customer: fxQ, supplier: fxs.supplier.rate },
    customs_value_usd: customsValueUsd,
    cif_usd: r(cifUsd),
    us_port: zone?.us_port ?? (input.terminal || "Lagos"),
    valid_days: heldDays(s.quote_valid_days ?? 7, lane?.valid_until ?? null, now),
    indicative: warnings.length > 0,
    warnings: uniq(warnings),
    review: uniq(review),
    rate_version: rateVersion(book),
  };
}

/** Pre-fill amounts for each of the four bills from the quote lines. */
/** The booking part of our fee; quotes made before the split was configurable used 50%. */
export const feeUpfront = (l: QuoteLine | undefined) => (l ? (l.upfront ?? Math.round(l.ngn / 2)) : 0);

export function billFromQuote(lines: QuoteLine[], payStage: 1 | 2 | 3 | 4, service: string) {
  const feeLine = lines.find((l) => l.key === "our_fee");
  const fee = feeLine?.ngn ?? 0;
  const up = feeUpfront(feeLine);
  const sum = (p: number) => lines.filter((l) => l.pay === p).reduce((a, l) => a + l.ngn, 0);
  if (service === "ship_only" || service === "ship_support") {
    // Ship-only and ship-plus-support pay everything we handle at once.
    return payStage === 1 ? sum(1) + fee : 0;
  }
  if (payStage === 1) return sum(1) + up;
  if (payStage === 4) return sum(4) + (fee - up);
  return sum(payStage);
}

/** The four-bill schedule for a quote: what the client pays at each stage. */
export function paymentSchedule(lines: QuoteLine[], service: string) {
  return ([1, 2, 3, 4] as const).map((p) => ({ pay: p, amount: billFromQuote(lines, p, service) })).filter((x) => x.amount > 0);
}
