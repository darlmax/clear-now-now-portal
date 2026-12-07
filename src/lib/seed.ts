import { hashPassword } from "./password";
import { computeQuote, billFromQuote } from "./quote";
import { seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "./seed-rates";
import type { CostActual, Payment, QuoteInput, StageEvent, TableName, Tables } from "./types";

export const DEMO_ADMIN = { email: "admin@clearnownow.test", password: "admin1234" };
export const DEMO_CUSTOMER = { email: "ada@example.com", password: "demo1234" };

/** Demo starting data: rate tables, one admin, one customer and one car at stage 9. */
export function seedData(): { [K in TableName]: Tables[K][] } {
  const settings = seedSettings();
  const book = {
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    freight: seedFreight(),
    towing: seedTowing(),
    delivery: seedDelivery(),
    refs: seedRefs(),
  };
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

  const adminId = "user-admin";
  const custId = "user-ada";
  const input: QuoteInput = {
    vin: "2T1BURHE0JC034821",
    make: "Toyota",
    model: "Corolla",
    year: 2018,
    engine_cc: 1800,
    fuel: "petrol",
    size_class: "sedan",
    left_hand_drive: true,
    clean_title: true,
    runs: true,
    price_paid_usd: 6700,
    pickup_zip: "75201",
    service: "full",
    method: "container",
    delivery_zone_id: "dz-island",
    delivery_address: "12 Admiralty Way, Lekki Phase 1, Lagos",
  };
  const q = computeQuote(input, book);
  if (!q.ok) throw new Error("seed quote failed");

  const quote = {
    id: "quote-demo",
    ref: "CNN-Q-7K3P9A",
    user_id: custId,
    input,
    lines: q.lines,
    total_ngn: q.total_ngn,
    low_ngn: q.low_ngn,
    high_ngn: q.high_ngn,
    fx_rate: q.fx_rate,
    us_port: q.us_port,
    created_at: day(-45),
    expires_at: day(-38),
  };
  const shipId = "ship-demo";
  const notes: [number, string, string][] = [
    [1, "Booked from your instant quote. Document checklist sent.", "quote.pdf"],
    [2, "ID, TIN, title and auction invoice checked. All passed.", "checks.pdf"],
    [3, "Firm quote confirmed with no change. Agreement signed.", "agreement.pdf"],
    [4, "Collected from Dallas, TX. 24 photos and condition report.", "pickup-photos.pdf"],
    [5, "EEI filed, ITN X20261104123456. Container booked.", "itn.pdf"],
    [6, "Sailed from Houston on MSC Lagos Express. ETA in 5 weeks.", "bill-of-lading.pdf"],
    [7, "Form M MF20260012345 approved. PAAR issued.", "paar.pdf"],
    [8, "Duty paid to Customs through the bank.", "duty-receipt.pdf"],
    [9, "Discharged at PTML terminal. 30-day clearing clock started.", "arrival-notice.pdf"],
  ];
  const events: StageEvent[] = notes.map(([stage, note, file], i) => ({
    id: `ev-${stage}`,
    shipment_id: shipId,
    stage,
    kind: "completed",
    note,
    proof_path: `seed/${file}`,
    proof_name: file,
    created_by: adminId,
    created_at: day(-44 + i * 4.5),
  }));
  events.push({
    id: "ev-10u",
    shipment_id: shipId,
    stage: 10,
    kind: "update",
    note: "Examination booked for Tuesday, parking slot confirmed.",
    proof_path: null,
    proof_name: null,
    created_by: adminId,
    created_at: day(-1),
  });

  const payments: Payment[] = ([1, 2, 3] as const).map((p) => ({
    id: `pay-${p}`,
    shipment_id: shipId,
    pay_stage: p,
    label: ["", "Our fee (50%), US costs, freight and insurance", "Duty, levies and VAT on the PAAR", "Agent, terminal, shipping line and port charges"][p],
    amount_ngn: p === 2 ? 4020000 : billFromQuote(q.lines, p, "full"),
    status: p === 3 ? "due" : "paid",
    reference: `CNN-PAY-DEMO${p}`,
    due_at: day(p === 3 ? 2 : -30 + p * 10),
    paid_at: p === 3 ? null : day(-31 + p * 10),
    method: p === 3 ? null : "paystack",
    last_reminder_at: null,
    created_at: day(-33 + p * 10),
  }));

  const actual = (line_key: string, amount_ngn: number): CostActual => ({
    id: `act-${line_key}`,
    shipment_id: shipId,
    line_key,
    amount_ngn,
    receipt_path: `seed/${line_key}-receipt.pdf`,
    updated_at: day(-10),
  });
  const qa = (k: string) => q.lines.find((l) => l.key === k)!.ngn;

  return {
    credentials: [
      { id: adminId, email: DEMO_ADMIN.email, hash: hashPassword(DEMO_ADMIN.password), created_at: day(-60) },
      { id: custId, email: DEMO_CUSTOMER.email, hash: hashPassword(DEMO_CUSTOMER.password), created_at: day(-46) },
    ],
    sessions: [],
    auth_tokens: [],
    profiles: [
      { id: adminId, email: DEMO_ADMIN.email, full_name: "Clear Now Now Ops", phone: "+2348000000000", role: "admin", created_at: day(-60) },
      { id: custId, email: DEMO_CUSTOMER.email, full_name: "Ada Okafor", phone: "+2348031234567", role: "customer", created_at: day(-46) },
    ],
    quotes: [quote],
    shipments: [
      {
        id: shipId,
        ref: "CNN-2026-004821",
        user_id: custId,
        quote_id: quote.id,
        service: "full",
        method: "container",
        vehicle: { vin: input.vin, year: 2018, make: "Toyota", model: "Corolla", engine_cc: 1800 },
        consignee_name: "Ada Okafor",
        phone: "+2348031234567",
        pickup_zip: "75201",
        delivery_address: input.delivery_address,
        current_stage: 9,
        status: "active",
        terminal: "PTML",
        vessel: "MSC Lagos Express",
        eta: day(-4),
        arrived_at: day(-4),
        firm_lines: q.lines,
        firm_total_ngn: q.total_ngn,
        firm_status: "accepted",
        firm_note: "Checked documents match the instant quote. No change.",
        firm_sent_at: day(-36),
        firm_decided_at: day(-36),
        port_alert_day: 0,
        created_at: day(-45),
        updated_at: day(-1),
      },
    ],
    stage_events: events,
    messages: [
      {
        id: "msg-1",
        shipment_id: shipId,
        stage: 9,
        author_id: custId,
        author_role: "customer",
        author_name: "Ada Okafor",
        body: "Thank you! When do you expect it out of the port?",
        created_at: day(-3),
      },
      {
        id: "msg-2",
        shipment_id: shipId,
        stage: 9,
        author_id: adminId,
        author_role: "admin",
        author_name: "Clear Now Now Ops",
        body: "Exam is booked for Tuesday. Once payment 3 is in, we aim to gate out within 7 days.",
        created_at: day(-2),
      },
    ],
    payments,
    cost_actuals: [
      actual("us_towing", qa("us_towing")),
      actual("export_filing", qa("export_filing")),
      actual("ocean_freight", qa("ocean_freight")),
      actual("insurance", qa("insurance")),
      actual("duty", 4020000),
    ],
    documents: [],
    rate_settings: settings,
    freight_lanes: book.freight,
    towing_zones: book.towing,
    delivery_zones: book.delivery,
    reference_values: book.refs,
    notifications: [],
  };
}
