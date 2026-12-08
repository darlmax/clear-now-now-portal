import Link from "next/link";
import { change, FinanceHead, financeTabs, Row, Tile, tone, type PeriodSP } from "@/components/FinanceParts";
import { requirePerm } from "@/lib/auth";
import { ngn } from "@/lib/format";
import { lastMonths, periods, profitAndLoss, shareOut, type Statement } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Staff · Profit & Loss" };

export default async function PnlPage({ searchParams }: { searchParams: Promise<PeriodSP> }) {
  const sp = await searchParams;
  const me = await requirePerm("pnl.view", "/admin/finance/pnl");
  const { cur, prev } = periods(sp.p, sp.from, sp.to);
  const months = lastMonths(6);
  const [{ statements }, ps] = await Promise.all([profitAndLoss([cur, prev, ...months]), getConfig("profit_share")]);
  const [A, B] = statements;
  const monthly = statements.slice(2);
  const share = shareOut(A.netProfit, ps);
  const cats = (k: "costsBy" | "otherIncomeBy") => Array.from(new Set([...Object.keys(A[k]), ...Object.keys(B[k])])).sort((x, y) => (A[k][y] ?? 0) - (A[k][x] ?? 0));
  const margin = (s: Statement) => (s.revenue ? `${Math.round((s.netProfit / s.revenue) * 100)}%` : "–");
  const tabs = financeTabs((p) => can(me.role, p));
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <FinanceHead
        here="/admin/finance/pnl"
        title="Profit & Loss"
        intro="Revenue is our fee, counted when the client's payment comes in, plus other income. Duty, freight, port and delivery money passes through to others and is never our income."
        sp={sp}
        cur={cur}
        allowed={tabs}
        exportHref={can(me.role, "finance.export") ? "/admin/finance/pnl/export" : null}
      />

      <p className="mt-5 text-sm font-semibold text-ink-2">
        {cur.label} <span className="font-normal">compared with {prev.label}</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile prevLabel={prev.label} label="Revenue" value={A.revenue} prev={B.revenue} />
        <Tile prevLabel={prev.label} label="Gross profit" value={A.grossProfit} prev={B.grossProfit} />
        <Tile prevLabel={prev.label} label="Running costs" value={A.costs} prev={B.costs} good={false} />
        <Tile prevLabel={prev.label} label="Net profit" value={A.netProfit} prev={B.netProfit} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] print:block">
        <section className="card p-5 print:break-inside-avoid">
          <h2 className="text-xl font-extrabold">Statement</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 uppercase">
                <th className="py-2 font-bold"> </th>
                <th className="py-2 text-right font-bold">{cur.label}</th>
                <th className="py-2 text-right font-bold">{prev.label}</th>
                <th className="hidden py-2 text-right font-bold sm:table-cell">Change</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={4} className="pt-3 pb-1 text-xs font-extrabold tracking-wide text-green uppercase">
                  Revenue
                </td>
              </tr>
              <Row sub label={`Our fees received (${A.feeFiles} ${A.feeFiles === 1 ? "file" : "files"})`} a={A.fees} b={B.fees} />
              {cats("otherIncomeBy").map((c) => (
                <Row key={c} sub label={`Other income: ${c}`} a={A.otherIncomeBy[c] ?? 0} b={B.otherIncomeBy[c] ?? 0} />
              ))}
              <Row strong label="Total revenue" a={A.revenue} b={B.revenue} />
              <Row sub neg label="Less: costs on files above what the client paid" a={A.absorbed} b={B.absorbed} />
              <Row strong label="Gross profit" a={A.grossProfit} b={B.grossProfit} />
              <tr>
                <td colSpan={4} className="pt-4 pb-1 text-xs font-extrabold tracking-wide text-green uppercase">
                  Running costs
                </td>
              </tr>
              {cats("costsBy").length === 0 && (
                <tr className="border-t border-line">
                  <td colSpan={4} className="py-2 pl-4 text-ink-2">
                    None recorded yet.
                  </td>
                </tr>
              )}
              {cats("costsBy").map((c) => (
                <Row key={c} sub neg label={c} a={A.costsBy[c] ?? 0} b={B.costsBy[c] ?? 0} />
              ))}
              <Row strong neg label="Total running costs" a={A.costs} b={B.costs} />
              <tr className="border-t-4 border-double border-navy/40 text-base font-extrabold">
                <td className="py-3">{A.netProfit < 0 ? "Net loss" : "Net profit"}</td>
                <td className={`py-3 text-right tabular-nums ${A.netProfit < 0 ? "text-danger" : "text-green"}`}>{ngn(A.netProfit)}</td>
                <td className={`py-3 text-right tabular-nums ${tone(B.netProfit)}`}>{ngn(B.netProfit)}</td>
                <td className="hidden py-3 text-right text-xs text-ink-2 sm:table-cell">{change(A.netProfit, B.netProfit)}</td>
              </tr>
              <tr className="text-xs text-ink-2">
                <td className="pb-1">Net margin (net profit ÷ revenue)</td>
                <td className="pb-1 text-right">{margin(A)}</td>
                <td className="pb-1 text-right">{margin(B)}</td>
                <td className="hidden sm:table-cell" />
              </tr>
            </tbody>
          </table>
        </section>

        <div className="flex flex-col gap-6 print:mt-6">
          <section className="card p-5 print:break-inside-avoid">
            <h2 className="text-xl font-extrabold">Where the profit goes</h2>
            {A.netProfit <= 0 ? (
              <p className="mt-2 text-sm text-ink-2">No profit to share for {cur.label}.</p>
            ) : (
              <ul className="mt-2 grid gap-1 text-sm">
                {share.tax > 0 && (
                  <li className="flex justify-between">
                    <span>Set aside for tax</span>
                    <b className="tabular-nums">{ngn(share.tax)}</b>
                  </li>
                )}
                <li className="flex justify-between">
                  <span>Kept in the business</span>
                  <b className="tabular-nums">{ngn(share.retained)}</b>
                </li>
                <li className="flex justify-between">
                  <span>For partners</span>
                  <b className="tabular-nums">{ngn(share.distributable)}</b>
                </li>
              </ul>
            )}
            <Link href={`/admin/finance/profit-sharing${qs ? `?${qs}` : ""}`} className="mt-3 inline-block text-sm font-bold text-sea underline print:hidden">
              Open Profit Sharing
            </Link>
          </section>
          <section className="card p-5 print:hidden">
            <h2 className="text-xl font-extrabold">Running costs</h2>
            <p className="mt-1 text-sm text-ink-2">Rent, salaries, data, fuel and other costs come from the Expenses page.</p>
            <Link href={`/admin/finance/expenses${qs ? `?${qs}` : ""}`} className="btn-primary mt-3 inline-flex !py-2 text-sm">
              Go to Expenses
            </Link>
          </section>
        </div>
      </div>

      <section className="card mt-6 p-5 print:break-inside-avoid">
        <h2 className="text-xl font-extrabold">Month by month</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 uppercase">
                <th className="py-2 font-bold">Month</th>
                <th className="py-2 text-right font-bold">Revenue</th>
                <th className="py-2 text-right font-bold">Gross profit</th>
                <th className="py-2 text-right font-bold">Running costs</th>
                <th className="py-2 text-right font-bold">Net profit</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((s, i) => (
                <tr key={months[i].from} className="border-t border-line">
                  <td className="py-2 font-semibold">{months[i].label}</td>
                  <td className="py-2 text-right tabular-nums">{ngn(s.revenue)}</td>
                  <td className="py-2 text-right tabular-nums">{ngn(s.grossProfit)}</td>
                  <td className="py-2 text-right tabular-nums">{ngn(s.costs)}</td>
                  <td className={`py-2 text-right font-bold tabular-nums ${s.netProfit < 0 ? "text-danger" : "text-green"}`}>{ngn(s.netProfit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
