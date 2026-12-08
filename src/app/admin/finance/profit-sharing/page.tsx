import { FinanceHead, financeTabs, type PeriodSP } from "@/components/FinanceParts";
import { ProfitShareEditor } from "@/components/ProfitShareEditor";
import { requirePerm } from "@/lib/auth";
import { ngn } from "@/lib/format";
import { lastMonths, periods, profitAndLoss, shareOut } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { getConfig, shareFor } from "@/lib/settings";

export const metadata = { title: "Staff · Profit Sharing" };

export default async function ProfitSharingPage({ searchParams }: { searchParams: Promise<PeriodSP> }) {
  const sp = await searchParams;
  const me = await requirePerm("pnl.view", "/admin/finance/profit-sharing");
  const { cur } = periods(sp.p, sp.from, sp.to);
  const months = lastMonths(6);
  const [{ statements }, ps] = await Promise.all([profitAndLoss([cur, ...months]), getConfig("profit_share")]);
  const A = statements[0];
  const share = shareOut(A.netProfit, { ...ps, ...shareFor(ps, cur.from.slice(0, 7)) });
  const monthly = statements.slice(1).map((s, i) => ({ m: months[i], s, sh: shareOut(s.netProfit, { ...ps, ...shareFor(ps, months[i].from.slice(0, 7)) }) }));
  const canShare = can(me.role, "profitshare.manage");
  const placeholder = ps.partners.some((p) => p.name.includes("[to confirm]"));
  const tabs = financeTabs((p) => can(me.role, p));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <FinanceHead
        here="/admin/finance/profit-sharing"
        title="Profit Sharing"
        intro="From the net profit on Profit & Loss: tax is set aside first, then what stays in the business to run it, and the partners share the rest by their percentage."
        sp={sp}
        cur={cur}
        allowed={tabs}
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] print:block">
        <section className="card p-5 print:break-inside-avoid">
          <h2 className="text-xl font-extrabold">Split for {cur.label}</h2>
          <p className="mt-1 text-sm text-ink-2">From the net profit for {cur.label}. Tax is set aside first, then the part kept to run the business; partners share the rest.</p>
          {placeholder && <p className="mt-2 rounded-lg bg-amber/10 px-3 py-2 text-xs font-semibold">Partner names and shares are placeholders until the owner sets them.</p>}
          {A.netProfit <= 0 ? (
            <p className="mt-4 rounded-xl bg-mist p-4 text-sm">
              There is no profit to share for this period
              {A.netProfit < 0 ? `: the business made a loss of ${ngn(-A.netProfit)}` : ""}.
            </p>
          ) : (
            <>
              <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-mist" aria-hidden>
                {share.tax > 0 && <div className="bg-ink-2" style={{ width: `${(share.tax / share.base) * 100}%` }} />}
                <div className="bg-navy" style={{ width: `${(share.retained / share.base) * 100}%` }} />
                <div
                  className="bg-green"
                  style={{
                    width: `${(share.distributable / share.base) * 100}%`,
                  }}
                />
              </div>
              <table className="mt-3 w-full text-sm">
                <tbody>
                  <tr className="border-t border-line font-bold">
                    <td className="py-2">Net profit</td>
                    <td className="py-2 text-right tabular-nums">{ngn(share.base)}</td>
                  </tr>
                  {ps.tax_pct > 0 && (
                    <tr className="border-t border-line">
                      <td className="py-2">
                        <span className="mr-2 inline-block size-2.5 rounded-full bg-ink-2" />
                        Set aside for tax ({ps.tax_pct}%)
                      </td>
                      <td className="py-2 text-right tabular-nums">{ngn(share.tax)}</td>
                    </tr>
                  )}
                  <tr className="border-t border-line">
                    <td className="py-2">
                      <span className="mr-2 inline-block size-2.5 rounded-full bg-navy" />
                      Kept in the business ({ps.retain_pct}%{ps.tax_pct > 0 ? " after tax" : ""})
                    </td>
                    <td className="py-2 text-right font-bold tabular-nums">{ngn(share.retained)}</td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="py-2">
                      <span className="mr-2 inline-block size-2.5 rounded-full bg-green" />
                      For partners
                    </td>
                    <td className="py-2 text-right font-bold tabular-nums">{ngn(share.distributable)}</td>
                  </tr>
                  {share.partners.map((p) => (
                    <tr key={p.label} className="border-t border-line">
                      <td className="py-2 pl-5 text-ink-2">
                        {p.label} ({p.pct}%){p.note ? ` · ${p.note}` : ""}
                      </td>
                      <td className="py-2 text-right tabular-nums">{ngn(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {canShare ? (
            <details className="mt-4 rounded-xl border border-line p-3 print:hidden">
              <summary className="cursor-pointer text-sm font-bold text-sea">Change what is kept and the partners</summary>
              <div className="mt-3">
                <ProfitShareEditor value={ps} net={A.netProfit} />
              </div>
            </details>
          ) : (
            <p className="mt-3 text-xs text-ink-2 print:hidden">Only the owner changes the split.</p>
          )}
        </section>

        <section className="card p-5 print:mt-6 print:break-inside-avoid">
          <h2 className="text-xl font-extrabold">Month by month</h2>
          <p className="mt-1 text-sm text-ink-2">Each month&apos;s split, using today&apos;s settings.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-2 uppercase">
                  <th className="py-2 font-bold">Month</th>
                  <th className="py-2 text-right font-bold">Net profit</th>
                  <th className="py-2 text-right font-bold">Kept</th>
                  {ps.partners.map((p) => (
                    <th key={p.name} className="py-2 text-right font-bold">
                      {p.name.replace(" [to confirm]", "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthly.map(({ m, s, sh }) => (
                  <tr key={m.from} className="border-t border-line">
                    <td className="py-2 font-semibold">{m.label}</td>
                    <td className={`py-2 text-right tabular-nums ${s.netProfit < 0 ? "text-danger" : ""}`}>{ngn(s.netProfit)}</td>
                    <td className="py-2 text-right tabular-nums">{ngn(sh.retained)}</td>
                    {sh.partners.map((p) => (
                      <td key={p.label} className="py-2 text-right tabular-nums">
                        {ngn(p.amount)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
