import { message, payment, shipmentDefaults, stageEvent } from "./factory";
import { hashPassword } from "./password";
import { billFromQuote, computeQuote, type RateBook } from "./quote";
import { demoHistory } from "./seed-demo";
import { PLACEHOLDER_FX, seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "./seed-rates";
import type { CostActual, Credential, Profile, Quote, QuoteInput, StaffRole, TableName, Tables } from "./types";

export const DEMO_STAFF_PASSWORD = "admin1234";
export const DEMO_ADMIN = { email: "admin@clearnownow.test", password: DEMO_STAFF_PASSWORD };
export const DEMO_CUSTOMER = { email: "ada@example.com", password: "demo1234" };
/** One demo login per staff role, so every permission can be tested. */
export const DEMO_STAFF: [StaffRole, string, string][] = [
  ["owner", "admin@clearnownow.test", "Demo Owner"],
  ["finance", "finance@clearnownow.test", "Demo Finance"],
  ["operations", "ops@clearnownow.test", "Demo Operations"],
  ["agent", "agent@clearnownow.test", "Demo Licensed Agent"],
  ["support", "support@clearnownow.test", "Demo Support"],
];

const baseInput: QuoteInput = {
  vin: "2T1BURHE0JC034821",
  make: "Toyota",
  model: "Corolla",
  year: 2018,
  manufacture_year: 2018,
  manufacture_month: 3,
  engine_cc: 1800,
  fuel: "petrol",
  size_class: "sedan",
  left_hand_drive: true,
  condition: "runs",
  title_status: "clean",
  clean_title: true,
  runs: true,
  price_paid_usd: 6700,
  pickup_zip: "75201",
  service: "full",
  method: "container",
  delivery_zone_id: "dz-island",
  delivery_address: "12 Admiralty Way, Lekki Phase 1, Lagos",
  arrival_status: "",
  arrival_date: "",
  bl_number: "",
  shipping_line: "",
  terminal: "",
  freight_paid_usd: 0,
  insurance_paid_usd: 0,
};

/**
 * Demo data: staff for every role, a client, a full-service car just arrived in Lagos
 * (dates in a consistent order: each payment lands before the step it funds), and a
 * clearing-only file waiting for the agent's manual review.
 */
export function seedData(): Partial<{ [K in TableName]: Tables[K][] }> {
  const settings = seedSettings();
  const fxs = { rate: PLACEHOLDER_FX, verified: false, expired: false, source: "placeholder" };
  const book: RateBook = {
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    fx: { customs: fxs, supplier: fxs, customer: fxs },
    freight: seedFreight(),
    towing: seedTowing(),
    delivery: seedDelivery(),
    refs: seedRefs(),
  };
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const custId = "user-ada";
  const ownerId = "user-admin";
  const opsId = "user-operations";

  const q = computeQuote(baseInput, book);
  if (!q.ok) throw new Error("seed quote failed");
  const quote: Quote = {
    id: "quote-demo",
    ref: "CNN-Q-7K3P9A",
    user_id: custId,
    input: baseInput,
    lines: q.lines,
    total_ngn: q.total_ngn,
    low_ngn: q.low_ngn,
    high_ngn: q.high_ngn,
    fx_rate: q.fx_rate,
    fx_snapshot: q.fx,
    us_port: q.us_port,
    indicative: q.indicative,
    warnings: q.warnings,
    review: q.review,
    rate_version: q.rate_version,
    created_at: day(-46),
    expires_at: day(-39),
  };

  const clearInput: QuoteInput = {
    ...baseInput,
    vin: "2T2BZMCA5KC123456",
    make: "Lexus",
    model: "RX 350",
    year: 2019,
    manufacture_year: 2019,
    engine_cc: 3500,
    size_class: "suv",
    price_paid_usd: 21000,
    pickup_zip: "",
    service: "clear_only",
    method: "roro",
    delivery_zone_id: "",
    delivery_address: "",
    title_status: "rebuilt",
    arrival_status: "at_sea",
    arrival_date: "",
    bl_number: "GRIM2026112233",
    shipping_line: "Grimaldi",
    terminal: "PTML",
    freight_paid_usd: 1350,
    insurance_paid_usd: 0,
  };
  const q2 = computeQuote(clearInput, book);
  if (!q2.ok) throw new Error("seed clear quote failed");
  const quote2: Quote = {
    ...quote,
    id: "quote-demo-2",
    ref: "CNN-Q-4MCL2R",
    input: clearInput,
    lines: q2.lines,
    total_ngn: q2.total_ngn,
    low_ngn: q2.low_ngn,
    high_ngn: q2.high_ngn,
    fx_rate: q2.fx_rate,
    fx_snapshot: q2.fx,
    us_port: q2.us_port,
    indicative: q2.indicative,
    warnings: q2.warnings,
    review: q2.review,
    rate_version: q2.rate_version,
    created_at: day(-3),
    expires_at: day(4),
  };

  const shipId = "ship-demo";
  // [stage, day, note, proof]: full service, 15 stages, Form M before pickup.
  const steps: [number, number, string, string][] = [
    [1, -45, "Booked from your instant quote. Agreement accepted. Document checklist sent.", "quote.pdf"],
    [2, -43, "ID, TIN, title and auction invoice checked by the licensed agent. All passed.", "checks.pdf"],
    [3, -41, "Firm quote confirmed with no change.", "firm-quote.pdf"],
    [4, -38, "Form M MF20260012345 registered and approved by your bank.", "form-m.pdf"],
    [5, -35, "Collected from Dallas, TX. 24 photos and condition report.", "pickup-photos.pdf"],
    [6, -32, "EEI filed, ITN X20261104123456. Container booked.", "itn.pdf"],
    [7, -30, "Sailed from Houston on MSC Lagos Express. Bill of lading attached.", "bill-of-lading.pdf"],
    [8, -12, "PAAR issued. Duty assessed at ₦4,020,000 (quote was ₦4,069,256).", "paar.pdf"],
    [9, -10, "Duty paid to Customs through the bank after your Payment 2.", "duty-receipt.pdf"],
    [10, -2, "Discharged at PTML terminal. Terminal free days run to the date shown.", "arrival-notice.pdf"],
  ];
  const events = steps.map(([stage, d, note, file]) =>
    stageEvent({
      id: `ev-${stage}`,
      shipment_id: shipId,
      stage,
      kind: "completed",
      note,
      proof_path: `seed/${file}`,
      proof_name: file,
      created_by: stage === 1 ? custId : opsId,
      actor_name: stage === 1 ? "Ada Okafor" : "Demo Operations",
      created_at: day(d),
    }),
  );
  events.push(
    stageEvent({
      id: "ev-11u",
      shipment_id: shipId,
      stage: 11,
      kind: "update",
      note: "Examination booked for Tuesday, parking slot confirmed.",
      created_by: opsId,
      actor_name: "Demo Operations",
      created_at: day(-1),
    }),
  );

  const pay = (n: 1 | 2 | 3, billed: number, paid: number | null, amount: number, label: string) =>
    payment({
      id: `pay-${n}`,
      shipment_id: shipId,
      pay_stage: n,
      label,
      amount_ngn: amount,
      status: paid === null ? "due" : "paid",
      reference: `CNN-PAY-DEMO${n}`,
      due_at: day(billed + 3),
      paid_at: paid === null ? null : day(paid),
      method: paid === null ? null : "paystack",
      created_by: opsId,
      created_at: day(billed),
    });
  const payments = [
    pay(1, -41, -40, billFromQuote(q.lines, 1, "full"), "US towing, export filing, ocean freight, insurance and the booking part of our fee"),
    pay(2, -12, -11, 4020000, "Duty, levies and VAT exactly as assessed on the PAAR"),
    pay(3, -2, null, billFromQuote(q.lines, 3, "full"), "Licensed agent, terminal, shipping line and port charges"),
  ];

  const actual = (line_key: string, amount_ngn: number, supplier: string): CostActual => ({
    id: `act-${line_key}`,
    shipment_id: shipId,
    line_key,
    amount_ngn,
    receipt_path: `seed/${line_key}-receipt.pdf`,
    supplier,
    status: "approved",
    supplier_paid_at: day(-30),
    supplier_paid_ref: `TRF-${line_key.toUpperCase()}`,
    created_by: opsId,
    approved_by: "user-finance",
    updated_at: day(-30),
  });
  const qa = (k: string) => q.lines.find((l) => l.key === k)!.ngn;

  const staffCreds: Credential[] = DEMO_STAFF.map(([role, email]) => ({
    id: role === "owner" ? ownerId : `user-${role}`,
    email,
    hash: hashPassword(DEMO_STAFF_PASSWORD),
    mfa_secret: null,
    mfa_enabled: false,
    disabled: false,
    created_at: day(-60),
  }));
  const staffProfiles: Profile[] = DEMO_STAFF.map(([role, email, name]) => ({
    id: role === "owner" ? ownerId : `user-${role}`,
    email,
    full_name: name,
    phone: "+2348000000000",
    role,
    account_type: "individual",
    whatsapp_opt_in: false,
    active: true,
    email_verified_at: day(-60),
    created_at: day(-60),
  }));

  const exp = (n: number, category: string, description: string, amount_ngn: number, kind: "expense" | "income" = "expense") => ({
    id: `exp-${n}-${category.slice(0, 6).replace(/\W/g, "")}`,
    kind,
    spent_on: day(n).slice(0, 10),
    category,
    description,
    amount_ngn,
    reference: "",
    receipt_path: null,
    status: "active" as const,
    void_reason: null,
    voided_by: null,
    voided_at: null,
    created_by: "user-finance",
    created_at: day(n),
  });
  const expenses = [
    exp(-2, "Internet and data bundles", "Office internet and staff data bundles", 25000),
    exp(-3, "Fuel for company vehicles", "Fuel for port runs to PTML and Tin Can", 30000),
    exp(-4, "Website hosting and domain", "Hosting, domain and SMS credit", 15000),
    exp(-5, "Paystack charges", "Paystack and bank transfer charges", 5000),
    exp(-7, "Stationery (paper, pens, files, envelopes)", "A4 paper, files and pens", 6500),
    exp(-8, "Refreshments and drinking water", "Dispenser water and tea for the office", 4000),
    exp(-6, "Commission received", "Marine insurer referral commission", 40000, "income"),
    exp(-33, "Internet and data bundles", "Office internet and staff data bundles", 25000),
    exp(-35, "Taxi, bike and bus fares", "Bike fares for port runs", 20000),
    exp(-38, "Online and social media adverts", "Instagram and WhatsApp adverts", 30000),
  ];
  const more = demoHistory(book, baseInput, clearInput, day);
  return {
    expenses: [...expenses, ...more.expenses],
    credentials: [
      ...staffCreds,
      { id: custId, email: DEMO_CUSTOMER.email, hash: hashPassword(DEMO_CUSTOMER.password), mfa_secret: null, mfa_enabled: false, disabled: false, created_at: day(-46) },
    ],
    profiles: [
      ...staffProfiles,
      {
        id: custId,
        email: DEMO_CUSTOMER.email,
        full_name: "Ada Okafor",
        phone: "+2348031234567",
        role: "customer",
        account_type: "individual",
        whatsapp_opt_in: true,
        active: true,
        email_verified_at: day(-46),
        created_at: day(-46),
      },
      ...more.profiles,
    ],
    quotes: [quote, quote2, ...more.quotes],
    shipments: [
      {
        ...shipmentDefaults(),
        id: shipId,
        ref: "CNN-2026-004821",
        user_id: custId,
        quote_id: quote.id,
        service: "full",
        method: "container",
        vehicle: { vin: baseInput.vin, year: 2018, make: "Toyota", model: "Corolla", engine_cc: 1800, manufacture_year: 2018 },
        consignee_name: "Ada Okafor",
        phone: "+2348031234567",
        pickup_zip: "75201",
        delivery_address: baseInput.delivery_address,
        current_stage: 10,
        terminal: "PTML",
        vessel: "MSC Lagos Express",
        shipping_line: "MSC",
        bl_number: "MEDU1234567",
        eta: day(-3),
        arrived_at: day(-2),
        firm_lines: q.lines,
        firm_total_ngn: q.total_ngn,
        firm_status: "accepted",
        firm_note: "Checked documents match the instant quote. No change.",
        firm_sent_at: day(-41),
        firm_decided_at: day(-41),
        assigned_to: opsId,
        escalation_owner: ownerId,
        agreement_version: "2026-12-draft-1",
        agreed_at: day(-45),
        created_at: day(-45),
        updated_at: day(-1),
      },
      {
        ...shipmentDefaults(),
        id: "ship-demo-2",
        ref: "CNN-2026-004822",
        user_id: custId,
        quote_id: quote2.id,
        service: "clear_only",
        method: "roro",
        vehicle: { vin: clearInput.vin, year: 2019, make: "Lexus", model: "RX 350", engine_cc: 3500, manufacture_year: 2019 },
        consignee_name: "Ada Okafor",
        phone: "+2348031234567",
        pickup_zip: "",
        delivery_address: "Released at the port",
        terminal: "PTML",
        shipping_line: "Grimaldi",
        bl_number: clearInput.bl_number,
        eta: day(12),
        review_status: "pending",
        review_reasons: q2.review,
        assigned_to: "user-agent",
        escalation_owner: ownerId,
        agreement_version: "2026-12-draft-1",
        agreed_at: day(-2),
        created_at: day(-2),
        updated_at: day(-2),
      },
      ...more.shipments,
    ],
    stage_events: [
      ...events,
      ...more.events,
      stageEvent({
        id: "ev2-1",
        shipment_id: "ship-demo-2",
        stage: 1,
        kind: "completed",
        note: `Booked from instant quote ${quote2.ref}. Please upload the bill of lading and documents on the checklist.`,
        proof_path: `quote/${quote2.ref}`,
        proof_name: `Quote ${quote2.ref}`,
        created_by: custId,
        actor_name: "Ada Okafor",
        created_at: day(-2),
      }),
    ],
    messages: [
      message({
        id: "msg-1",
        shipment_id: shipId,
        stage: 10,
        author_id: custId,
        author_role: "customer",
        author_name: "Ada Okafor",
        body: "Thank you! When do you expect it out of the port?",
        created_at: day(-1.5),
      }),
      message({
        id: "msg-2",
        shipment_id: shipId,
        stage: 10,
        author_id: opsId,
        author_role: "operations",
        author_name: "Demo Operations",
        body: "Exam is booked for Tuesday. Once Payment 3 is in, the terminal release can go ahead. We'll update you at each step.",
        created_at: day(-1),
      }),
      message({
        id: "msg-3",
        shipment_id: shipId,
        stage: 10,
        author_id: opsId,
        author_role: "operations",
        author_name: "Demo Operations",
        body: "Internal: PTML free days end on day 3. Chase Payment 3 tomorrow morning.",
        internal: true,
        created_at: day(-1),
      }),
    ],
    payments: [...payments, ...more.payments],
    cost_actuals: [
      actual("us_towing", qa("us_towing"), "Demo Towing LLC"),
      actual("export_filing", qa("export_filing"), "Demo Forwarding"),
      actual("ocean_freight", qa("ocean_freight"), "MSC"),
      actual("insurance", qa("insurance"), "Demo Insurer"),
      { ...actual("duty", 4020000, "Nigeria Customs Service"), supplier_paid_at: day(-10), supplier_paid_ref: "DUTY-RCPT-0012" },
    ],
  };
}
