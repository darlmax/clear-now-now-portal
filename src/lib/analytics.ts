/**
 * Business analytics for the owner (Staff > Analytics). Everything is worked out from the
 * live records: quotes, files, stage history, payments and the finance ledger. Duty and
 * freight are pass-through money and never counted as revenue; revenue here is our fee.
 */
import { db } from "./db";
import { financeBook } from "./finance";
import { getConfig } from "./settings";
import { ALL_SERVICES, SERVICE_LABEL, stagesFor } from "./stages";
import type { AccountType, Service } from "./types";
import { clockLevel, portClock } from "./workflow";

export type AnalyticsFilter = { days?: string; service?: string };
const DAY = 86_400_000;

const monthKey = (iso: string) => iso.slice(0, 7);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export async function analytics(f: AnalyticsFilter, now = new Date()) {
  const days = Number(f.days) || 0;
  const since = days ? new Date(now.getTime() - days * DAY).toISOString() : "";
  const svc = ALL_SERVICES.includes(f.service as Service) ? (f.service as Service) : null;
  const inRange = (iso: string | null | undefined) => !!iso && (!since || iso >= since);

  const [book, quotesAll, events, pt] = await Promise.all([financeBook({}), db.list("quotes"), db.list("stage_events"), getConfig("port_times")]);
  const { files: allFiles, profiles } = book;
  const files = allFiles.filter((x) => !svc || x.s.service === svc);
  const quotes = quotesAll.filter((q) => !svc || q.input.service === svc);
  const staff = profiles.filter((p) => p.role !== "customer");
  const name = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? "Unassigned";

  /* Headline figures for the period */
  const qIn = quotes.filter((q) => inRange(q.created_at));
  const fIn = files.filter((x) => inRange(x.s.created_at));
  const bookedQuoteIds = new Set(files.map((x) => x.s.quote_id));
  const converted = qIn.filter((q) => bookedQuoteIds.has(q.id)).length;
  const paidIn = files.flatMap((x) => x.payments).filter((p) => p.status === "paid" && inRange(p.paid_at));
  const completedIn = files.filter((x) => x.s.status === "completed" && inRange(x.s.updated_at));
  const cycle = completedIn.map((x) => (new Date(x.s.updated_at).getTime() - new Date(x.s.created_at).getTime()) / DAY);
  const overdue = files.flatMap((x) => x.payments).filter((p) => p.status === "due" && p.due_at && p.due_at < now.toISOString());
  const kpi = {
    quotes: qIn.length,
    bookings: fIn.length,
    conversion: pct(converted, qIn.length),
    quoteValue: avg(qIn.map((q) => q.total_ngn)),
    cashIn: paidIn.reduce((a, p) => a + p.amount_ngn, 0),
    feeEarned: fIn.reduce((a, x) => a + x.L.feeEarned, 0),
    feeBooked: fIn.reduce((a, x) => a + x.L.fee, 0),
    estimatedMargin: fIn.reduce((a, x) => a + x.L.estimatedMargin, 0),
    avgFee: avg(fIn.map((x) => x.L.fee)),
    open: files.filter((x) => x.s.status === "active" || x.s.status === "issue").length,
    issues: files.filter((x) => x.s.status === "issue").length,
    completed: completedIn.length,
    cycleDays: Math.round(avg(cycle)),
    outstanding: files.reduce((a, x) => a + x.L.outstanding, 0),
    overdueCount: overdue.length,
    overdueAmount: overdue.reduce((a, p) => a + p.amount_ngn, 0),
    refunded: fIn.reduce((a, x) => a + x.L.refunded, 0),
    indicativeShare: pct(qIn.filter((q) => q.indicative).length, qIn.length),
  };

  /* Last 12 months, oldest first */
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const trend = months.map((m) => {
    const fm = files.filter((x) => monthKey(x.s.created_at) === m);
    return {
      month: m,
      label: new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
      quotes: quotes.filter((q) => monthKey(q.created_at) === m).length,
      bookings: fm.length,
      feeEarned: fm.reduce((a, x) => a + x.L.feeEarned, 0),
      cashIn: files.flatMap((x) => x.payments).filter((p) => p.status === "paid" && p.paid_at && monthKey(p.paid_at) === m).reduce((a, p) => a + p.amount_ngn, 0),
      signups: profiles.filter((p) => p.role === "customer" && monthKey(p.created_at) === m).length,
    };
  });

  /* By service */
  const byService = ALL_SERVICES.map((s) => {
    const qs = qIn.filter((q) => q.input.service === s);
    const fs = fIn.filter((x) => x.s.service === s);
    return {
      service: s,
      label: SERVICE_LABEL[s],
      quotes: qs.length,
      bookings: fs.length,
      conversion: pct(qs.filter((q) => bookedQuoteIds.has(q.id)).length, qs.length),
      feeEarned: fs.reduce((a, x) => a + x.L.feeEarned, 0),
      margin: fs.reduce((a, x) => a + x.L.estimatedMargin, 0),
      avgQuote: avg(qs.map((q) => q.total_ngn)),
    };
  }).filter((r) => !svc || r.service === svc);

  /* Funnel for quotes made in the period */
  const ids = new Set(qIn.map((q) => q.id));
  const fromQuotes = files.filter((x) => ids.has(x.s.quote_id));
  const funnel = [
    { step: "Instant quotes", n: qIn.length },
    { step: "Saved to an account", n: qIn.filter((q) => q.user_id).length },
    { step: "Booked", n: fromQuotes.length },
    { step: "Payment 1 paid", n: fromQuotes.filter((x) => x.payments.some((p) => p.kind === "stage" && p.pay_stage === 1 && p.status === "paid")).length },
    { step: "Completed", n: fromQuotes.filter((x) => x.s.status === "completed").length },
  ];

  /* Open files by the step they are waiting on */
  const active = files.filter((x) => x.s.status === "active" || x.s.status === "issue");
  const pipeMap = new Map<string, number>();
  for (const x of active) {
    const next = stagesFor(x.s.service, x.s.cargo).find((st) => st.no === x.s.current_stage + 1);
    const k = next ? next.title : "Final checks";
    pipeMap.set(k, (pipeMap.get(k) ?? 0) + 1);
  }
  const pipeline = [...pipeMap.entries()].map(([stage, n]) => ({ stage, n })).sort((a, b) => b.n - a.n);

  /* Time per stage: from the previous completed stage (or booking) to this one */
  const doneEvents = events.filter((e) => e.kind === "completed" || e.kind === "override");
  const stageTimes = new Map<string, { title: string; typical: number; days: number[] }>();
  for (const x of files) {
    const ev = doneEvents.filter((e) => e.shipment_id === x.s.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
    let prev = x.s.created_at;
    for (const e of ev) {
      const st = stagesFor(x.s.service, x.s.cargo).find((s) => s.no === e.stage);
      if (!st) continue;
      if (inRange(e.created_at)) {
        const row = stageTimes.get(st.key) ?? { title: st.title, typical: st.days, days: [] };
        row.days.push(Math.max(0, (new Date(e.created_at).getTime() - new Date(prev).getTime()) / DAY));
        stageTimes.set(st.key, row);
      }
      prev = e.created_at;
    }
  }
  const order: string[] = stagesFor(svc ?? "full").map((s) => s.key);
  const pos = (k: string) => (order.includes(k) ? order.indexOf(k) : 99);
  const stageTime = [...stageTimes.entries()]
    .map(([key, r]) => ({ key, title: r.title, typical: r.typical, avg: Math.round(avg(r.days) * 10) / 10, count: r.days.length }))
    .sort((a, b) => pos(a.key) - pos(b.key));

  /* Delays and port charges exposure */
  const delayMap = new Map<string, number>();
  for (const x of active.filter((x) => x.s.delay_reason)) delayMap.set(x.s.delay_party || "Not stated", (delayMap.get(x.s.delay_party || "Not stated") ?? 0) + 1);
  const port = { late: 0, soon: 0, ok: 0 };
  for (const x of active) {
    const l = clockLevel(portClock(x.s, pt, now));
    if (l) port[l]++;
  }
  const risk = {
    delays: [...delayMap.entries()].map(([party, n]) => ({ party, n })).sort((a, b) => b.n - a.n),
    delayed: active.filter((x) => x.s.delay_reason).length,
    port,
    reviews: active.filter((x) => x.s.review_status === "pending").length,
    firmWaiting: active.filter((x) => x.s.firm_status === "awaiting_client").length,
  };

  /* Clients */
  const clientIds = [...new Set(fIn.map((x) => x.s.user_id))];
  const clientRows = clientIds
    .map((id) => {
      const fs = fIn.filter((x) => x.s.user_id === id);
      const p = profiles.find((u) => u.id === id);
      return { id, name: p?.full_name ?? "Unknown", type: (p?.account_type ?? "individual") as AccountType, files: fs.length, fee: fs.reduce((a, x) => a + x.L.fee, 0), received: fs.reduce((a, x) => a + x.L.received, 0) };
    })
    .sort((a, b) => b.fee - a.fee);
  const TYPES: [AccountType, string][] = [
    ["individual", "Individuals"],
    ["dealer", "Car dealers"],
    ["commercial", "Commercial importers"],
  ];
  const byType = TYPES.map(([t, label]) => {
    const cs = clientRows.filter((c) => c.type === t);
    return { type: t, label, clients: cs.length, files: cs.reduce((a, c) => a + c.files, 0), fee: cs.reduce((a, c) => a + c.fee, 0) };
  });
  const allTimeFiles = new Map<string, number>();
  for (const x of files) allTimeFiles.set(x.s.user_id, (allTimeFiles.get(x.s.user_id) ?? 0) + 1);
  const clients = {
    top: clientRows.slice(0, 10),
    byType,
    active: clientIds.length,
    repeat: [...allTimeFiles.values()].filter((n) => n > 1).length,
    signups: profiles.filter((p) => p.role === "customer" && inRange(p.created_at)).length,
  };

  /* Staff workload */
  const workload = staff
    .filter((p) => p.active !== false)
    .map((p) => ({
      id: p.id,
      name: p.full_name,
      role: p.role,
      open: active.filter((x) => x.s.assigned_to === p.id).length,
      stagesDone: events.filter((e) => e.created_by === p.id && e.kind === "completed" && inRange(e.created_at)).length,
      updates: events.filter((e) => e.created_by === p.id && e.kind !== "completed" && inRange(e.created_at)).length,
    }))
    .filter((w) => w.open + w.stagesDone + w.updates > 0)
    .sort((a, b) => b.open - a.open || b.stagesDone - a.stagesDone);
  const unassigned = active.filter((x) => !x.s.assigned_to).length;

  /* Vehicles quoted */
  const makes = new Map<string, number>();
  for (const q of qIn) {
    const m = (q.input.make || "Unknown").trim();
    makes.set(m, (makes.get(m) ?? 0) + 1);
  }
  const topMakes = [...makes.entries()].map(([make, n]) => ({ make, n })).sort((a, b) => b.n - a.n).slice(0, 8);

  /* One row per file in the period, for the spreadsheet */
  const rows = fIn.map((x) => ({
    ref: x.s.ref,
    booked: x.s.created_at.slice(0, 10),
    service: SERVICE_LABEL[x.s.service],
    client: x.client?.full_name ?? "",
    account_type: x.client?.account_type ?? "",
    status: x.s.status,
    stage: x.s.current_stage,
    assigned_to: name(x.s.assigned_to),
    quote_total_ngn: Math.round(x.L.rows.reduce((a, r) => a + r.quoted, 0)),
    fee_ngn: Math.round(x.L.fee),
    fee_earned_ngn: Math.round(x.L.feeEarned),
    received_ngn: Math.round(x.L.received),
    outstanding_ngn: Math.round(x.L.outstanding),
    estimated_margin_ngn: Math.round(x.L.estimatedMargin),
    delay: x.s.delay_reason ?? "",
  }));

  return { kpi, trend, byService, funnel, pipeline, stageTime, risk, clients, workload, unassigned, topMakes, rows, filter: { days, service: svc } };
}
