import { audit } from "@/lib/audit";
import { staffForRoute } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { can } from "@/lib/roles";
import { periods, profitAndLoss, shareOut } from "@/lib/pnl";
import { getConfig } from "@/lib/settings";

/** Profit and loss for the chosen period, with the previous period, profit share and every entry, as a spreadsheet. */
export async function GET(req: Request) {
  const u = await staffForRoute("finance.export");
  if (!u || !can(u.role, "pnl.view")) return new Response("Not allowed", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { cur, prev } = periods(sp.p, sp.from, sp.to);
  const [{ statements, entries }, ps] = await Promise.all([profitAndLoss([cur, prev]), getConfig("profit_share")]);
  const [A, B] = statements;
  await audit(u, "pnl.exported", "finance", "pnl", {
    after: { from: cur.from, to: cur.to },
  });
  const rows: (string | number | null)[][] = [
    ["Clear Now Now: profit and loss"],
    ["Period", cur.label, `${cur.from} to ${cur.to}`],
    ["Compared with", prev.label, `${prev.from} to ${prev.to}`],
    [],
    ["Line", cur.label, prev.label],
  ];
  const add = (l: string, a: number, b: number) => rows.push([l, a, b]);
  add("Our fees received", A.fees, B.fees);
  for (const c of new Set([...Object.keys(A.otherIncomeBy), ...Object.keys(B.otherIncomeBy)])) add(`Other income: ${c}`, A.otherIncomeBy[c] ?? 0, B.otherIncomeBy[c] ?? 0);
  add("Total revenue", A.revenue, B.revenue);
  add("Less: costs on files above what the client paid", -A.absorbed, -B.absorbed);
  add("Gross profit", A.grossProfit, B.grossProfit);
  for (const c of new Set([...Object.keys(A.costsBy), ...Object.keys(B.costsBy)])) add(`Running cost: ${c}`, -(A.costsBy[c] ?? 0), -(B.costsBy[c] ?? 0));
  add("Total running costs", -A.costs, -B.costs);
  add("Net profit", A.netProfit, B.netProfit);
  const s = shareOut(A.netProfit, ps);
  rows.push(
    [],
    ["Profit share", cur.label],
    ["Net profit", s.base],
    [`Set aside for tax (${ps.tax_pct}%)`, s.tax],
    [`Kept in the business (${ps.retain_pct}%)`, s.retained],
    ["For partners", s.distributable],
  );
  for (const p of s.partners) rows.push([`${p.label} (${p.pct}%)`, p.amount]);
  rows.push([], ["Entries in the period"], ["date", "type", "category", "description", "amount_ngn", "reference", "status", "cancel_reason"]);
  for (const e of entries.filter((x) => x.spent_on >= cur.from && x.spent_on <= cur.to))
    rows.push([e.spent_on, e.kind, e.category, e.description, e.amount_ngn, e.reference, e.status, e.void_reason]);
  return csvResponse(`profit-and-loss-${cur.from}-to-${cur.to}.csv`, rows);
}
