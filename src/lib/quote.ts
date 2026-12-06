import type {
  DeliveryZone,
  FreightLane,
  QuoteInput,
  QuoteLine,
  QuoteResult,
  ReferenceValue,
  TowingZone,
} from "./types";

export type RateBook = {
  settings: Record<string, number>;
  freight: FreightLane[];
  towing: TowingZone[];
  delivery: DeliveryZone[];
  refs: ReferenceValue[];
};

const r = (n: number) => Math.round(n);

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

/** Statutory charges using the blueprint page 12 formula. All inputs in naira. */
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

export function computeQuote(input: QuoteInput, book: RateBook, now = new Date()): QuoteResult {
  const s = book.settings;
  const reasons: string[] = [];
  const maxAge = s.max_age_years ?? 12;
  const minYear = now.getFullYear() - maxAge;

  if (!input.left_hand_drive) reasons.push("Nigeria only accepts left-hand drive cars. We can't ship a right-hand drive car.");
  if (!input.year || input.year < minYear)
    reasons.push(`The car must be made in ${minYear} or later (the ${maxAge}-year age limit, counted from the date of manufacture).`);
  if (!input.clean_title)
    reasons.push("We need a clean title, or a lien letter from the bank if the car is financed, before we can move it.");
  if (!(input.price_paid_usd > 0)) reasons.push("Enter the price on the invoice or bill of sale.");

  const zone = findTowingZone(book.towing, input.pickup_zip);
  if (!zone) reasons.push("Enter a valid 5-digit US ZIP code for pickup.");

  const delivery = book.delivery.find((d) => d.id === input.delivery_zone_id);
  const needsDelivery = input.service === "full";
  if (needsDelivery && !delivery) reasons.push("Choose where in Nigeria the car should be delivered.");

  if (reasons.length || !zone) return { ok: false, reasons };

  const lane =
    book.freight.find((f) => f.us_port === zone.us_port && f.method === input.method && f.size_class === input.size_class) ??
    book.freight.find((f) => f.us_port === zone.us_port && f.method === input.method);
  if (!lane) return { ok: false, reasons: [`We don't have a ${input.method === "roro" ? "RoRo" : "container"} rate from ${zone.us_port} yet. Please try the other method or contact us.`] };

  const fx = s.fx_rate;
  const towUsd = zone.usd + (input.runs ? 0 : s.non_runner_usd ?? 0);
  const filingUsd = s.export_filing_usd;
  const freightUsd = lane.usd;
  const insUsd = Math.max(s.insurance_min_usd ?? 0, (input.price_paid_usd + freightUsd) * (s.insurance_pct / 100));

  const ref = referenceValue(book.refs, input.make, input.model, input.year);
  const customsValueUsd = Math.max(input.price_paid_usd, ref?.usd ?? 0);
  const cifUsd = customsValueUsd + freightUsd + insUsd;

  const lines: QuoteLine[] = [
    { key: "us_towing", label: "US towing to port", group: "shipping", usd: towUsd, ngn: r(towUsd * fx), pay: 1, basis: "held", detail: `${zone.label} to ${zone.us_port}${input.runs ? "" : ", non-runner"}` },
    { key: "export_filing", label: "Export filing (EEI, ITN, title)", group: "shipping", usd: filingUsd, ngn: r(filingUsd * fx), pay: 1, basis: "held" },
    { key: "ocean_freight", label: `Ocean freight (${input.method === "roro" ? "RoRo" : "container share"})`, group: "shipping", usd: freightUsd, ngn: r(freightUsd * fx), pay: 1, basis: "held", detail: `${zone.us_port} to Lagos` },
    { key: "insurance", label: "Marine insurance", group: "shipping", usd: r(insUsd), ngn: r(insUsd * fx), pay: 1, basis: "held" },
  ];

  if (input.service === "full") {
    const isNew = input.year >= now.getFullYear();
    const d = dutyBreakdown(cifUsd * fx, s, input.engine_cc, input.fuel, isNew);
    lines.push(
      {
        key: "duty",
        label: "Customs duty, levies and VAT",
        group: "clearing",
        ngn: r(d.total),
        pay: 2,
        basis: "estimate",
        detail: `On a Customs value of $${customsValueUsd.toLocaleString("en-US")}${ref && ref.usd > input.price_paid_usd ? " (our reference value, higher than the price paid)" : ""}. Duty ${r(d.parts.duty).toLocaleString()}, VAT ${r(d.parts.vat).toLocaleString()}, levy ${r(d.parts.levy).toLocaleString()}, surcharge ${r(d.parts.surcharge).toLocaleString()}, processing ${r(d.parts.processing).toLocaleString()}, ECOWAS ${r(d.parts.ecowas).toLocaleString()}${d.parts.green ? `, green tax ${r(d.parts.green).toLocaleString()}` : ""}`,
      },
      { key: "port_charges", label: "Port, terminal and line charges", group: "clearing", ngn: r(input.method === "roro" ? s.port_roro_ngn : s.port_container_ngn), pay: 3, basis: "estimate" },
      { key: "agent", label: "Licensed agent and examination", group: "clearing", ngn: r(s.agent_fee_ngn), pay: 3, basis: "estimate" },
      { key: "delivery", label: "Door delivery", group: "delivery", ngn: r(delivery?.ngn ?? 0), pay: 4, basis: "estimate", detail: delivery?.name },
    );
  }

  const feeKey = input.service === "full" ? "fee_full_ngn" : input.service === "ship_only" ? "fee_ship_only_ngn" : "fee_ship_support_ngn";
  lines.push({ key: "our_fee", label: "Clear Now Now fee", group: "fee", ngn: r(s[feeKey]), pay: "1+4", basis: "fixed" });

  const total = lines.reduce((a, l) => a + l.ngn, 0);
  const variable = lines.filter((l) => l.basis === "estimate").reduce((a, l) => a + l.ngn, 0);
  return {
    ok: true,
    lines,
    total_ngn: total,
    low_ngn: r(total - variable * ((s.range_low_pct ?? 0) / 100)),
    high_ngn: r(total + variable * ((s.contingency_pct ?? 0) / 100)),
    fx_rate: fx,
    customs_value_usd: customsValueUsd,
    cif_usd: r(cifUsd),
    us_port: zone.us_port,
    valid_days: heldDays(s.quote_valid_days ?? 7, lane.valid_until, now),
  };
}

/** Pre-fill amounts for each of the four bills from the quote lines. */
export function billFromQuote(lines: QuoteLine[], payStage: 1 | 2 | 3 | 4, service: string) {
  const fee = lines.find((l) => l.key === "our_fee")?.ngn ?? 0;
  const sum = (p: number) => lines.filter((l) => l.pay === p).reduce((a, l) => a + l.ngn, 0);
  if (service !== "full") {
    // Ship-only and ship-plus-support pay everything we handle at stage 3.
    return payStage === 1 ? sum(1) + fee : 0;
  }
  if (payStage === 1) return sum(1) + Math.round(fee / 2);
  if (payStage === 4) return sum(4) + (fee - Math.round(fee / 2));
  return sum(payStage);
}
