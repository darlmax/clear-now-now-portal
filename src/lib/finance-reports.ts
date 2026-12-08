import "server-only";
import { groupCategories } from "./expense-categories";
import { periods, profitAndLoss, type Period, type RevenueLine } from "./pnl";
import { getConfig } from "./settings";
import { ALL_SERVICES, SERVICE_LABEL } from "./stages";
import type { Expense } from "./types";

export type ReportSP = { r?: string; p?: string; from?: string; to?: string; service?: string; source?: string; cat?: string };

export type RevenueReport = {
  kind: "revenue";
  cur: Period;
  prev: Period;
  lines: RevenueLine[];
  total: number;
  prevTotal: number;
  byService: [string, number][];
  bySource: [string, number][];
};
export type ExpenseReport = {
  kind: "expenses";
  cur: Period;
  prev: Period;
  lines: Expense[];
  total: number;
  prevTotal: number;
  byCategory: [string, number][];
  byGroup: [string, number][];
  groups: ReturnType<typeof groupCategories>;
};

const sortDesc = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
const add = (o: Record<string, number>, k: string, v: number) => ((o[k] = (o[k] ?? 0) + v), o);

/** Revenue report: our fee on every paid client payment plus other income, filtered by service or source. */
export async function revenueReport(sp: ReportSP): Promise<RevenueReport> {
  const { cur, prev } = periods(sp.p, sp.from, sp.to);
  const { revenueLines } = await profitAndLoss([]);
  const keep = (l: RevenueLine) => (!sp.source || l.source === sp.source) && (!sp.service || l.service === sp.service);
  const lines = revenueLines(cur).filter(keep);
  const before = revenueLines(prev).filter(keep);
  const byService: Record<string, number> = {};
  const bySource: Record<string, number> = {};
  for (const l of lines) {
    add(byService, l.service ? (SERVICE_LABEL[l.service as (typeof ALL_SERVICES)[number]] ?? l.service) : "Not from a client file", l.amount);
    add(bySource, l.source === "fee" ? "Our fees on client files" : l.label.split(":")[0], l.amount);
  }
  const sum = (x: RevenueLine[]) => x.reduce((a, l) => a + l.amount, 0);
  return { kind: "revenue", cur, prev, lines, total: sum(lines), prevTotal: sum(before), byService: sortDesc(byService), bySource: sortDesc(bySource) };
}

/** Expense report: every running cost in the period, filtered by category or group ("#Group"). */
export async function expenseReport(sp: ReportSP): Promise<ExpenseReport> {
  const { cur, prev } = periods(sp.p, sp.from, sp.to);
  const [{ entries }, ps] = await Promise.all([profitAndLoss([]), getConfig("profit_share")]);
  const groups = groupCategories(ps.categories);
  const groupOf = (c: string) => groups.find((g) => g.items.includes(c))?.group || "Other";
  const keep = (e: Expense) =>
    e.kind === "expense" && e.status === "active" && (!sp.cat || (sp.cat.startsWith("#") ? groupOf(e.category) === sp.cat.slice(1) : e.category === sp.cat));
  const inP = (e: Expense, p: Period) => e.spent_on >= p.from && e.spent_on <= p.to;
  const lines = entries.filter((e) => keep(e) && inP(e, cur));
  const before = entries.filter((e) => keep(e) && inP(e, prev));
  const byCategory: Record<string, number> = {};
  const byGroup: Record<string, number> = {};
  for (const e of lines) {
    add(byCategory, e.category, Number(e.amount_ngn));
    add(byGroup, groupOf(e.category), Number(e.amount_ngn));
  }
  const sum = (x: Expense[]) => x.reduce((a, e) => a + Number(e.amount_ngn), 0);
  return { kind: "expenses", cur, prev, lines, total: sum(lines), prevTotal: sum(before), byCategory: sortDesc(byCategory), byGroup: sortDesc(byGroup), groups };
}

export type Grain = "day" | "week" | "month";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (s: string) => new Date(`${s}T00:00:00`);

/** The default grain for a period: days for up to a month, weeks up to a quarter, months beyond. */
export const defaultGrain = (p: Period): Grain => {
  const days = (at(p.to).getTime() - at(p.from).getTime()) / 86_400_000 + 1;
  return days <= 31 ? "day" : days <= 92 ? "week" : "month";
};

/** Totals per day, week (Monday start) or month across a period, for the trend charts. Future buckets are left out. */
export function trend(p: Period, grain: Grain, items: { date: string; amount: number }[], today = new Date()) {
  const end = p.to < ymd(today) ? p.to : ymd(today);
  const out: { from: string; to: string; label: string; short: string; value: number }[] = [];
  let d = at(p.from);
  if (grain === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (grain === "month") d = new Date(d.getFullYear(), d.getMonth(), 1);
  while (ymd(d) <= end && out.length < 400) {
    const a = new Date(d);
    const b = grain === "day" ? new Date(d) : grain === "week" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6) : new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const from = ymd(a) < p.from ? p.from : ymd(a);
    const to = ymd(b) > p.to ? p.to : ymd(b);
    const label =
      grain === "day"
        ? `${a.getDate()} ${MON[a.getMonth()]} ${a.getFullYear()}`
        : grain === "week"
          ? `Week of ${a.getDate()} ${MON[a.getMonth()]}`
          : `${MON[a.getMonth()]} ${a.getFullYear()}`;
    const short = grain === "day" ? `${a.getDate()} ${MON[a.getMonth()]}` : grain === "week" ? `${a.getDate()} ${MON[a.getMonth()]}` : MON[a.getMonth()];
    out.push({ from, to, label, short, value: items.filter((x) => x.date >= from && x.date <= to).reduce((s, x) => s + x.amount, 0) });
    d =
      grain === "day"
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
        : grain === "week"
          ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)
          : new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  return out;
}

/** Average per 30 days over the part of the period that has passed: "at this pace, a month comes to…". */
export function monthlyPace(p: Period, total: number, today = new Date()) {
  const end = p.to < ymd(today) ? p.to : ymd(today);
  const days = Math.max(1, (at(end).getTime() - at(p.from).getTime()) / 86_400_000 + 1);
  return Math.round((total / days) * 30);
}
