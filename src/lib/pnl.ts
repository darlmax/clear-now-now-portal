import "server-only";
import { feeShare, shipmentLedger } from "./finance";
import { baselineLinesPure } from "./lines";
import { feeUpfront } from "./quote";
import type { ProfitShare } from "./settings";
import type { Expense } from "./types";

/** A reporting period: inclusive dates, YYYY-MM-DD. */
export type Period = { from: string; to: string; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmt = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
};

export const PRESETS = [
  ["this_month", "This month"],
  ["last_month", "Last month"],
  ["this_quarter", "This quarter"],
  ["last_quarter", "Last quarter"],
  ["this_year", "This year"],
  ["last_year", "Last year"],
  ["custom", "Pick dates"],
] as const;
export type Preset = (typeof PRESETS)[number][0];

/** The period asked for, and the one just before it of the same kind (for the comparison column). */
export function periods(preset: string | undefined, from?: string, to?: string, today = new Date()): { cur: Period; prev: Period } {
  const y = today.getFullYear();
  const m = today.getMonth();
  const month = (yy: number, mm: number): Period => {
    const a = new Date(yy, mm, 1);
    const b = new Date(yy, mm + 1, 0);
    return {
      from: ymd(a),
      to: ymd(b),
      label: `${MONTHS[a.getMonth()]} ${a.getFullYear()}`,
    };
  };
  const quarter = (yy: number, q: number): Period => {
    const a = new Date(yy, q * 3, 1);
    const b = new Date(yy, q * 3 + 3, 0);
    return {
      from: ymd(a),
      to: ymd(b),
      label: `Q${(((q % 4) + 4) % 4) + 1} ${a.getFullYear()}`,
    };
  };
  const year = (yy: number): Period => ({
    from: `${yy}-01-01`,
    to: `${yy}-12-31`,
    label: String(yy),
  });
  const q = Math.floor(m / 3);
  switch (preset) {
    case "last_month":
      return { cur: month(y, m - 1), prev: month(y, m - 2) };
    case "this_quarter":
      return { cur: quarter(y, q), prev: quarter(y, q - 1) };
    case "last_quarter":
      return { cur: quarter(y, q - 1), prev: quarter(y, q - 2) };
    case "this_year":
      return { cur: year(y), prev: year(y - 1) };
    case "last_year":
      return { cur: year(y - 1), prev: year(y - 2) };
    case "custom": {
      const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
      if (ok(from) && ok(to) && from! <= to!) {
        const a = new Date(`${from}T00:00:00`);
        const b = new Date(`${to}T00:00:00`);
        const days = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
        const pb = new Date(a.getTime() - 86_400_000);
        const pa = new Date(a.getTime() - days * 86_400_000);
        return {
          cur: { from: from!, to: to!, label: `${fmt(from!)} to ${fmt(to!)}` },
          prev: {
            from: ymd(pa),
            to: ymd(pb),
            label: `${fmt(ymd(pa))} to ${fmt(ymd(pb))}`,
          },
        };
      }
      return { cur: month(y, m), prev: month(y, m - 1) };
    }
    default:
      return { cur: month(y, m), prev: month(y, m - 1) };
  }
}

/** The local date (YYYY-MM-DD) of a stored timestamp. */
const dayOf = (iso: string | null | undefined) => (iso ? ymd(new Date(iso)) : "");
const inP = (d: string, p: Period) => !!d && d >= p.from && d <= p.to;

export type Statement = {
  fees: number;
  feeFiles: number;
  otherIncome: number;
  otherIncomeBy: Record<string, number>;
  revenue: number;
  absorbed: number;
  grossProfit: number;
  costs: number;
  costsBy: Record<string, number>;
  netProfit: number;
};

export type RevenueLine = {
  date: string;
  source: "fee" | "income";
  fileId: string | null;
  fileRef: string;
  client: string;
  service: string | null;
  label: string;
  reference: string;
  amount: number;
};

export type ShareLine = {
  label: string;
  pct: number;
  amount: number;
  note?: string;
};
export type ShareResult = {
  base: number;
  tax: number;
  afterTax: number;
  retained: number;
  distributable: number;
  partners: ShareLine[];
  partnerPctTotal: number;
};

/** Profit share of a net profit: tax set aside first, then the part kept in the business, then partners split the rest. Nothing is shared from a loss. */
export function shareOut(net: number, ps: ProfitShare): ShareResult {
  const base = Math.max(0, Math.round(net));
  const tax = Math.round((base * clampPct(ps.tax_pct)) / 100);
  const afterTax = base - tax;
  const retained = Math.round((afterTax * clampPct(ps.retain_pct)) / 100);
  const distributable = afterTax - retained;
  const partnerPctTotal = ps.partners.reduce((a, p) => a + (Number(p.pct) || 0), 0);
  const partners = ps.partners.map((p) => ({
    label: p.name,
    pct: Number(p.pct) || 0,
    note: p.note,
    amount: Math.round((distributable * (Number(p.pct) || 0)) / 100),
  }));
  // Rounding remainder goes to the business so the split always adds up to the naira.
  const rest = distributable - partners.reduce((a, p) => a + p.amount, 0);
  return {
    base,
    tax,
    afterTax,
    retained: retained + (partnerPctTotal === 100 ? rest : 0),
    distributable: distributable - (partnerPctTotal === 100 ? rest : 0),
    partners,
    partnerPctTotal,
  };
}
export const clampPct = (n: number) => Math.min(100, Math.max(0, Number(n) || 0));

/**
 * Profit and loss from what the portal records. Revenue is our fee only, counted when the client's payment
 * is received (cash basis); duty, freight and other pass-through money is never income. Shortfalls on
 * fully costed files (real third-party costs above what the client paid) count against gross profit.
 */
export async function profitAndLoss(periodsWanted: Period[]) {
  const { db } = await import("./db");
  const { getConfig } = await import("./settings");
  const rule = await getConfig("revenue_rule");
  const [ships, quotes, payments, actuals, refunds, expenses, events] = await Promise.all([
    db.list("shipments"),
    db.list("quotes"),
    db.list("payments"),
    db.list("cost_actuals"),
    db.list("refunds"),
    db.list("expenses", { order: ["spent_on", "desc"] }),
    db.list("stage_events"),
  ]);
  /** The day a file was delivered or released (its last stage completed), for the "earned at delivery" rule. */
  const doneOn = (s: (typeof ships)[number]) => {
    if (s.status !== "completed") return "";
    const last = events.filter((e) => e.shipment_id === s.id && (e.kind === "completed" || e.kind === "override")).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    return dayOf(last?.created_at ?? s.updated_at);
  };
  /** When our fee from a payment counts as revenue: on payment (cash basis), or once the file is delivered (earned basis). */
  const earnedOn = (payDay: string, s: (typeof ships)[number]) => {
    if (rule.basis !== "delivery") return payDay;
    const d = doneOn(s);
    if (!d) return "";
    return d > payDay ? d : payDay;
  };
  const files = ships.map((s) => {
    const quote = quotes.find((x) => x.id === s.quote_id) ?? null;
    const lines = baselineLinesPure(s, quote?.lines);
    const feeLine = lines.find((l) => l.key === "our_fee");
    const fee = feeLine?.ngn ?? 0;
    const ps = payments.filter((p) => p.shipment_id === s.id && p.status === "paid");
    const as = actuals.filter((a) => a.shipment_id === s.id);
    const L = shipmentLedger(
      s,
      quote,
      payments.filter((p) => p.shipment_id === s.id),
      as,
      refunds.filter((r) => r.shipment_id === s.id),
    );
    const settledOn = L.settled ? as.filter((a) => a.status === "approved").reduce((d, a) => (dayOf(a.updated_at) > d ? dayOf(a.updated_at) : d), "") : "";
    return { s, fee, up: feeUpfront(feeLine), ps, L, settledOn };
  });
  // Only approved entries count. An expense waiting for the founders' approval is not yet a cost.
  const live = expenses.filter((e) => e.status === "active" && (e.approval ?? "approved") === "approved");

  const statement = (p: Period): Statement => {
    let fees = 0;
    const feeFileIds = new Set<string>();
    for (const f of files)
      for (const pay of f.ps)
        if (inP(earnedOn(dayOf(pay.paid_at), f.s), p)) {
          const v = feeShare(pay, f.fee, f.up, f.s.service);
          if (v) feeFileIds.add(f.s.id);
          fees += v;
        }
    const absorbed = files.filter((f) => f.L.settled && inP(f.settledOn, p)).reduce((a, f) => a + Math.max(0, f.fee - (f.L.realizedMargin ?? f.fee)), 0);
    const by = (kind: Expense["kind"]) => {
      const out: Record<string, number> = {};
      for (const e of live.filter((x) => x.kind === kind && inP(x.spent_on, p))) out[e.category || "Other"] = (out[e.category || "Other"] ?? 0) + Number(e.amount_ngn);
      return out;
    };
    const otherIncomeBy = by("income");
    const costsBy = by("expense");
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    const otherIncome = sum(otherIncomeBy);
    const costs = sum(costsBy);
    const revenue = fees + otherIncome;
    const grossProfit = revenue - absorbed;
    return {
      fees: Math.round(fees),
      feeFiles: feeFileIds.size,
      otherIncome,
      otherIncomeBy,
      revenue: Math.round(revenue),
      absorbed: Math.round(absorbed),
      grossProfit: Math.round(grossProfit),
      costs,
      costsBy,
      netProfit: Math.round(grossProfit - costs),
    };
  };
  /** Every item of revenue in a period: our fee part of each client payment, and other income entries. */
  const revenueLines = (p: Period): RevenueLine[] => {
    const out: RevenueLine[] = [];
    for (const f of files)
      for (const pay of f.ps) {
        const d = earnedOn(dayOf(pay.paid_at), f.s);
        const v = inP(d, p) ? feeShare(pay, f.fee, f.up, f.s.service) : 0;
        if (v)
          out.push({
            date: d,
            source: "fee",
            fileId: f.s.id,
            fileRef: f.s.ref,
            client: f.s.consignee_name,
            service: f.s.service,
            label: pay.label || `Payment ${pay.pay_stage}`,
            reference: pay.reference,
            amount: Math.round(v),
          });
      }
    for (const e of live.filter((x) => x.kind === "income" && inP(x.spent_on, p)))
      out.push({
        date: e.spent_on,
        source: "income",
        fileId: null,
        fileRef: "",
        client: "",
        service: null,
        label: `${e.category}: ${e.description}`,
        reference: e.reference,
        amount: Number(e.amount_ngn),
      });
    return out.sort((a, b) => (a.date < b.date ? 1 : -1));
  };
  /** Contribution margin per file: our fee, less what we absorbed on it, less running costs tagged to it. */
  const margins = files.map((f) => {
    const tagged = live.filter((e) => e.kind === "expense" && e.shipment_id === f.s.id).reduce((a, e) => a + Number(e.amount_ngn), 0);
    const absorbed = f.L.settled ? Math.max(0, f.fee - (f.L.realizedMargin ?? f.fee)) : 0;
    return { id: f.s.id, ref: f.s.ref, service: f.s.service, status: f.s.status, client: f.s.consignee_name, fee: f.fee, feeReceived: f.L.feeEarned, absorbed, tagged, margin: Math.round(f.fee - absorbed - tagged), settled: f.L.settled };
  });
  return { statements: periodsWanted.map(statement), entries: expenses, revenueLines, margins, basis: rule.basis };
}

/** The last n calendar months, oldest first, for the month-by-month table. */
export function lastMonths(n: number, today = new Date()): Period[] {
  return Array.from({ length: n }, (_, i) => {
    const a = new Date(today.getFullYear(), today.getMonth() - (n - 1 - i), 1);
    const b = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    return {
      from: ymd(a),
      to: ymd(b),
      label: `${MONTHS[a.getMonth()].slice(0, 3)} ${a.getFullYear()}`,
    };
  });
}
