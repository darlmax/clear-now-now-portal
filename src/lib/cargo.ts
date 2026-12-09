import "server-only";
import { audit } from "./audit";
import { db, nowIso, uid } from "./db";
import { sendEmail } from "./notify";
import { randomRef } from "./portal";
import type { CargoDetails, CargoEnquiry, PayStage, Profile, Quote, QuoteInput, QuoteLine, Service } from "./types";

/**
 * Containers and commercial cargo, quote to delivery. There is no instant price: the licensed agent
 * prices each enquiry line by line, a second person approves the quote, then the client accepts it
 * in the portal and the file runs through the same stages, bills, gates and ledger as a vehicle file.
 */

import { CONTAINER_LABEL } from "./file-title";
export { CONTAINER_LABEL, fileTitle } from "./file-title";

export const CARGO_SERVICES: { key: Service; label: string }[] = [
  { key: "clear_only", label: "Clear a container (released at the port)" },
  { key: "clear_deliver", label: "Clear and deliver a container" },
  { key: "full", label: "Ship, clear and deliver a container" },
];

/** What the vehicle columns show for a cargo file. */
export function cargoVehicle(e: Pick<CargoEnquiry, "container" | "commodity">) {
  return { vin: "", year: 0, make: CONTAINER_LABEL[e.container], model: e.commodity.slice(0, 80), engine_cc: 0 };
}

export type DraftLine = { label: string; payee: "third_party" | "company"; ngn: number; pay: PayStage; detail?: string };

/** Builds the stored quote for a cargo enquiry. Our fee is split between payment 1 and payment 4 as for cars. */
export function buildCargoQuote(e: CargoEnquiry, service: Service, lines: DraftLine[], fee: number, feeUpfront: number, validDays: number, userId: string | null): Quote {
  const group = (l: DraftLine): QuoteLine["group"] => (l.pay === 1 && service === "full" ? "shipping" : l.pay === 4 ? "delivery" : "clearing");
  const qlines: QuoteLine[] = [
    ...lines.map((l, i) => ({ key: `cargo_${i + 1}`, label: l.label, group: group(l), ngn: Math.round(l.ngn), pay: l.pay, basis: "estimate" as const, payee: l.payee, detail: l.detail })),
    { key: "our_fee", label: "Clear Now Now service fee", group: "fee", ngn: Math.round(fee), pay: "1+4", basis: "fixed", payee: "company", upfront: Math.round(Math.min(fee, feeUpfront)) },
  ];
  const total = qlines.reduce((a, l) => a + l.ngn, 0);
  const input: QuoteInput = {
    vin: "",
    make: CONTAINER_LABEL[e.container],
    model: e.commodity.slice(0, 80),
    year: 0,
    manufacture_year: 0,
    manufacture_month: 0,
    engine_cc: 0,
    fuel: "petrol",
    size_class: "sedan",
    left_hand_drive: true,
    condition: "runs",
    title_status: "clean",
    clean_title: true,
    runs: true,
    price_paid_usd: e.value_usd,
    pickup_zip: "",
    service,
    method: "container",
    delivery_zone_id: "",
    delivery_address: "",
    arrival_status: "",
    arrival_date: "",
    bl_number: "",
    shipping_line: "",
    terminal: "",
    freight_paid_usd: 0,
    insurance_paid_usd: 0,
  };
  const created = new Date();
  return {
    id: uid(),
    ref: randomRef("CNN-CQ-"),
    user_id: userId,
    input,
    lines: qlines,
    total_ngn: total,
    low_ngn: total,
    high_ngn: total,
    fx_rate: 0,
    fx_snapshot: null,
    us_port: e.origin || "",
    indicative: false,
    warnings: ["Priced by hand by our licensed agent. Duty follows the PAAR; port charges follow the real invoices, with receipts."],
    review: null,
    rate_version: "cargo-manual",
    followup_opt_in: false,
    followups_sent: 0,
    source: "",
    cargo_enquiry_id: e.id,
    created_at: created.toISOString(),
    expires_at: new Date(created.getTime() + validDays * 86_400_000).toISOString(),
  };
}

/** After a second person approves: the client is told the quote is ready to accept. */
export async function publishCargoQuote(by: Pick<Profile, "id" | "full_name" | "role">, enquiryId: string, quoteId: string) {
  const e = await db.get("cargo_enquiries", { id: enquiryId });
  const q = await db.get("quotes", { id: quoteId });
  if (!e || !q) throw new Error("Enquiry or quote not found.");
  await db.update("cargo_enquiries", { id: e.id }, { status: "quoted", quote_id: q.id, quoted_ngn: q.total_ngn, updated_at: nowIso() });
  await audit(by, "cargo.quote_published", "cargo_enquiry", e.id, { after: { quote: q.ref, total: q.total_ngn } });
  const { SITE_URL } = await import("./config");
  await sendEmail(
    e.user_id,
    e.email,
    `Your container quote ${q.ref} is ready`,
    `Hello ${e.name},\n\nOur licensed agent has priced your enquiry ${e.ref} (${CONTAINER_LABEL[e.container]}, ${e.commodity.slice(0, 80)}).\nTotal: ₦${Math.round(q.total_ngn).toLocaleString()}, held until ${new Date(q.expires_at).toDateString()}.\n\nSee every line and accept it here:\n${SITE_URL}/cargo/quote/${q.ref}\n\nClear Now Now`,
  );
}
