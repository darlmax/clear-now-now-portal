import { payment, shipmentDefaults, stageEvent } from "./factory";
import { billFromQuote, computeQuote, type RateBook } from "./quote";
import { stagesFor } from "./stages";
import type { Expense, Payment, Profile, Quote, QuoteInput, Service, Shipment, StageEvent } from "./types";

/**
 * Extra demo history, only loaded with SEED_DEMO_DATA: about a year of client files across every service,
 * the payments that earn our fee, and a year of running costs, so the dashboard, finance pages and reports
 * have something to show. Fixed pseudo-random numbers keep it the same on every install.
 */
export function demoHistory(book: RateBook, base: QuoteInput, clear: QuoteInput, day: (n: number) => string) {
  let seed = 20261208;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

  const PEOPLE = [
    "Chinedu Eze",
    "Funke Adebayo",
    "Ibrahim Musa",
    "Ngozi Nwosu",
    "Tunde Bakare",
    "Amaka Obi",
    "Segun Alabi",
    "Halima Bello",
    "Emeka Okeke",
    "Bisi Ogunleye",
    "Uche Nnaji",
    "Kemi Lawal",
    "Yusuf Danjuma",
    "Ifeoma Chukwu",
  ];
  const CARS: [string, string, number, string, number, string][] = [
    ["Toyota", "Camry", 2017, "sedan", 2500, "4T1BF1FK5HU312345"],
    ["Honda", "Accord", 2018, "sedan", 2400, "1HGCV1F34JA123456"],
    ["Lexus", "ES 350", 2016, "sedan", 3500, "58ABK1GG8GU012345"],
    ["Toyota", "Highlander", 2019, "suv", 3500, "5TDJZRFH4KS123456"],
    ["Ford", "Explorer", 2018, "suv", 3500, "1FM5K8D84JGA12345"],
    ["Mercedes-Benz", "GLE 350", 2017, "suv", 3500, "4JGDA5HB5HA123456"],
    ["Toyota", "Sienna", 2016, "minivan", 3500, "5TDYK3DC4GS123456"],
    ["Hyundai", "Elantra", 2019, "sedan", 2000, "5NPD84LF9KH123456"],
    ["Toyota", "Tacoma", 2017, "pickup", 3500, "3TMCZ5AN2HM123456"],
    ["Kia", "Sorento", 2018, "suv", 2400, "5XYPGDA35JG123456"],
  ];
  // Weighted mix: full service and clearing are the bulk of the work.
  const MIX: Service[] = [
    "full",
    "full",
    "full",
    "full",
    "clear_only",
    "clear_only",
    "clear_only",
    "clear_deliver",
    "clear_deliver",
    "clear_deliver",
    "ship_only",
    "ship_only",
    "ship_support",
  ];
  const ZONES = ["dz-island", "dz-mainland", "dz-outer", "dz-ogun"];
  const ZIPS = ["75201", "30301", "07102", "60601", "77002", "33101"];
  const LINES = ["MSC", "Maersk", "Grimaldi", "CMA CGM"];

  const profiles: Profile[] = PEOPLE.map((name, i) => ({
    id: `user-demo-${i + 1}`,
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    full_name: name,
    phone: `+23480${String(31000000 + i * 7919).slice(0, 8)}`,
    role: "customer",
    account_type: i % 5 === 4 ? "dealer" : "individual",
    whatsapp_opt_in: i % 3 !== 0,
    active: true,
    email_verified_at: day(-340 + i * 22),
    created_at: day(-340 + i * 22),
  }));

  const quotes: Quote[] = [];
  const shipments: Shipment[] = [];
  const payments: Payment[] = [];
  const events: StageEvent[] = [];

  for (let i = 0; i < 34; i++) {
    const service = MIX[Math.floor(rnd() * MIX.length)];
    const age = Math.round(330 - i * 9.5 - rnd() * 6); // booked this many days ago, oldest first
    const who = profiles[i % profiles.length];
    if (-age < -340 + (i % profiles.length) * 22) who.created_at = who.email_verified_at = day(-age - 3);
    const [make, model, year, size, cc, vin] = pick(CARS);
    const shipping = service === "full" || service === "ship_only" || service === "ship_support";
    const input: QuoteInput = {
      ...(shipping ? base : clear),
      vin: vin.slice(0, 11) + String(100000 + i * 3571).slice(-6),
      make,
      model,
      year,
      manufacture_year: year,
      engine_cc: cc,
      size_class: size as QuoteInput["size_class"],
      price_paid_usd: Math.round((4000 + rnd() * 16000) / 100) * 100,
      service,
      method: service === "clear_only" || service === "clear_deliver" ? pick(["roro", "container"] as const) : "container",
      pickup_zip: shipping ? pick(ZIPS) : "",
      delivery_zone_id: service === "full" || service === "clear_deliver" ? pick(ZONES) : "",
      delivery_address: service === "full" || service === "clear_deliver" ? "Lagos" : "",
      title_status: "clean",
      shipping_line: shipping ? "" : pick(LINES),
    };
    const q = computeQuote(input, book);
    if (!q.ok) continue;
    const id = `demo-${String(i + 1).padStart(2, "0")}`;
    const quote: Quote = {
      id: `quote-${id}`,
      ref: `CNN-Q-D${String(1000 + i)}`,
      user_id: who.id,
      input,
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
      created_at: day(-age - 2),
      expires_at: day(-age + 5),
    };
    quotes.push(quote);

    const stages = stagesFor(service);
    const span = shipping ? 70 : 30; // typical days from booking to the end
    const done = age >= span || rnd() < 0.08;
    const reached = done ? stages.length : Math.max(1, Math.min(stages.length - 1, Math.round((age / span) * stages.length)));
    const issue = !done && rnd() < 0.15;
    const at = (stageNo: number) => -age + Math.round(((stageNo - 1) / Math.max(1, stages.length - 1)) * Math.min(age, span));
    shipments.push({
      ...shipmentDefaults(),
      id,
      ref: `CNN-2026-00${String(4700 + i)}`,
      user_id: who.id,
      quote_id: quote.id,
      service,
      method: input.method,
      vehicle: { vin: input.vin, year, make, model, engine_cc: cc, manufacture_year: year },
      consignee_name: who.full_name,
      phone: who.phone,
      pickup_zip: input.pickup_zip,
      delivery_address: input.delivery_address || "Released at the port",
      current_stage: reached,
      status: done ? "completed" : issue ? "issue" : "active",
      delay_reason: issue ? pick(["Customs examination queue", "Shipping line DO delayed", "Terminal system down"]) : null,
      terminal: pick(["PTML", "Tin Can", "Apapa"]),
      shipping_line: pick(LINES),
      firm_lines: q.lines,
      firm_total_ngn: q.total_ngn,
      firm_status: "accepted",
      agreement_version: "2026-12-draft-1",
      agreed_at: day(-age),
      assigned_to: "user-operations",
      escalation_owner: "user-admin",
      created_at: day(-age),
      updated_at: day(Math.min(-1, at(reached))),
    });
    for (let n = 1; n <= reached; n++)
      events.push(
        stageEvent({
          id: `ev-${id}-${n}`,
          shipment_id: id,
          stage: n,
          kind: "completed",
          note: stages[n - 1].title,
          created_by: "user-operations",
          actor_name: "Demo Operations",
          created_at: day(Math.min(-1, at(n))),
        }),
      );

    // Payments: each is billed when its stage is reached and paid a day or two later.
    const payAt: Record<number, number> = { 1: 1 };
    for (const s of stages) if (s.pay) payAt[s.pay] = s.no;
    payAt[4] = stages.length - 1;
    for (const p of [1, 2, 3, 4] as const) {
      const amount = billFromQuote(q.lines, p, service);
      const stageNo = payAt[p];
      if (!amount || !stageNo || stageNo > reached) continue;
      const billed = Math.min(-1, at(stageNo));
      const paid = done || stageNo < reached || rnd() < 0.6;
      payments.push(
        payment({
          id: `pay-${id}-${p}`,
          shipment_id: id,
          pay_stage: p,
          label: `Payment ${p}`,
          amount_ngn: amount,
          status: paid ? "paid" : "due",
          reference: `CNN-PAY-${id.toUpperCase()}-${p}`,
          due_at: day(billed + 3),
          paid_at: paid ? day(Math.min(-0.5, billed + 1 + Math.round(rnd() * 2))) : null,
          method: paid ? pick(["paystack", "transfer"] as const) : null,
          created_by: "user-finance",
          created_at: day(billed),
        }),
      );
    }
  }

  // A year of running costs: monthly bills, plus smaller admin costs through each month.
  const expenses: Expense[] = [];
  const add = (d: number, category: string, description: string, amount: number, kind: "expense" | "income" = "expense") =>
    expenses.push({
      id: `exp-d${expenses.length + 1}`,
      kind,
      spent_on: day(d).slice(0, 10),
      category,
      description,
      amount_ngn: amount,
      reference: "",
      receipt_path: null,
      status: "active",
      void_reason: null,
      voided_by: null,
      voided_at: null,
      created_by: "user-finance",
      created_at: day(d),
    });
  for (let m = 11; m >= 1; m--) {
    const d0 = -m * 30;
    add(d0 + 1, "Office rent", "Monthly office rent", 150000);
    add(d0 + 27, "Salaries and wages", "Staff salaries", 300000 + (m < 6 ? 120000 : 0));
    add(d0 + 3, "Internet and data bundles", "Office internet and staff data", 25000);
    add(d0 + 5, "Diesel and petrol for generator", "Generator diesel", 30000 + Math.round(rnd() * 25000));
    add(d0 + 6, "Electricity (prepaid units and bills)", "Prepaid electricity units", 15000 + Math.round(rnd() * 10000));
    add(d0 + 8, "Fuel for company vehicles", "Fuel for port runs", 25000 + Math.round(rnd() * 20000));
    add(d0 + 12, "Taxi, bike and bus fares", "Bike and bus fares to the ports", 8000 + Math.round(rnd() * 10000));
    add(d0 + 14, "Stationery (paper, pens, files, envelopes)", "Paper, files and pens", 3000 + Math.round(rnd() * 5000));
    add(d0 + 15, "Refreshments and drinking water", "Water and tea for the office", 3000 + Math.round(rnd() * 3000));
    add(d0 + 17, "Printing and photocopying", "Printing client documents", 2500 + Math.round(rnd() * 4000));
    add(d0 + 19, "Bank charges", "Bank and transfer charges", 2000 + Math.round(rnd() * 3000));
    add(d0 + 20, "Paystack charges", "Paystack fees", 4000 + Math.round(rnd() * 6000));
    add(d0 + 22, "Office cleaning and cleaning supplies", "Cleaner and supplies", 10000);
    if (m % 2 === 0) add(d0 + 10, "Online and social media adverts", "Instagram and WhatsApp adverts", 30000 + Math.round(rnd() * 40000));
    if (m % 3 === 0) add(d0 + 11, "Courier and dispatch", "Courier of original documents", 12000);
    if (m % 3 === 1) add(d0 + 16, "Generator repairs and servicing", "Generator service", 25000);
    if (m % 4 === 0) add(d0 + 18, "Commission received", "Marine insurer referral commission", 40000 + Math.round(rnd() * 30000), "income");
  }
  add(-300, "Customs licence and renewal", "Licensed agent annual renewal", 250000);
  add(-280, "Computers and phones", "Two office laptops", 650000);
  add(-200, "Association dues (ANLCA, NAGAFF)", "Annual association dues", 60000);
  add(-150, "Accounting and audit fees", "Half-year bookkeeping", 120000);
  add(-90, "Flyers, banners and signage", "Office signage and flyers", 85000);
  add(-60, "Demurrage or storage we absorbed", "Two days' storage on a delayed file", 45000);

  return { profiles, quotes, shipments, payments, events, expenses };
}
