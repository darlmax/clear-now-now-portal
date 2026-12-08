import Link from "next/link";
import { change, FinanceHead, financeTabs } from "@/components/FinanceParts";
import { requirePerm } from "@/lib/auth";
import { TrendChart } from "@/components/TrendChart";
import { defaultGrain, expenseReport, monthlyPace, revenueReport, trend, type Grain, type ReportSP } from "@/lib/finance-reports";
import { date, ngn } from "@/lib/format";
import { PRESETS } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { ALL_SERVICES, SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Staff · Finance reports" };

function Bars({ title, rows, total }: { title: string; rows: [string, number][]; total: number }) {
  return (
    <div className="card p-5 print:break-inside-avoid">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Nothing in this period.</p>
      ) : (
        <ul className="mt-3 grid gap-2 text-sm">
          {rows.map(([k, v]) => (
            <li key={k} className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto_2.5rem] items-center gap-3">
              <span className="truncate" title={k}>
                {k}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-mist">
                <span className="block h-full rounded-full bg-navy" style={{ width: `${(v / (rows[0][1] || 1)) * 100}%` }} />
              </span>
              <b className="tabular-nums">{ngn(v)}</b>
              <span className="text-right text-xs text-ink-2 tabular-nums">{total ? Math.round((v / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportSP & { g?: string }> }) {
  const sp = await searchParams;
  const me = await requirePerm("pnl.view", "/admin/finance/reports");
  const isExp = sp.r === "expenses";
  const R = isExp ? await expenseReport(sp) : await revenueReport(sp);
  const tabs = financeTabs((p) => can(me.role, p));
  const qs = new URLSearchParams(Object.entries({ ...sp, r: isExp ? "expenses" : "revenue" }).filter(([, v]) => v) as [string, string][]).toString();
  const canExport = can(me.role, "finance.export");
  const tot = R.total;
  const grain: Grain = sp.g === "day" || sp.g === "week" || sp.g === "month" ? sp.g : defaultGrain(R.cur);
  const series = trend(
    R.cur,
    grain,
    R.kind === "expenses" ? R.lines.map((e) => ({ date: e.spent_on, amount: Number(e.amount_ngn) })) : R.lines.map((l) => ({ date: l.date, amount: l.amount })),
  );
  // Compare whole days, weeks or months only: the one in progress would always look like a drop.
  const today = new Date().toISOString().slice(0, 10);
  const done = series.filter((p) => p.to < today);
  const last = done[done.length - 1];
  const before = done[done.length - 2];
  const growth = last && before && before.value ? Math.round(((last.value - before.value) / before.value) * 100) : null;
  const pace = monthlyPace(R.cur, tot);
  const G = { day: "Daily", week: "Weekly", month: "Monthly" } as const;
  const grainHref = (g: Grain) =>
    `/admin/finance/reports?${new URLSearchParams(Object.entries({ ...sp, r: isExp ? "expenses" : "revenue", g }).filter(([, v]) => v) as [string, string][]).toString()}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <FinanceHead
        here="/admin/finance/reports"
        title={isExp ? "Expense report" : "Revenue report"}
        intro={
          isExp
            ? "Every running cost in the period, by group and category. Pick a group or a single category to narrow it down."
            : "Our fee on every client payment received, plus other income. Duty, freight and other pass-through money is not revenue."
        }
        sp={sp}
        cur={R.cur}
        allowed={tabs}
        exportHref={canExport ? `/admin/finance/reports/export?${qs}` : null}
        noPeriodForm
      />
      <div className="mt-5 flex gap-2 print:hidden">
        {(
          [
            ["revenue", "Revenue report"],
            ["expenses", "Expense report"],
          ] as const
        ).map(([k, l]) => (
          <Link
            key={k}
            href={`/admin/finance/reports?r=${k}${sp.p ? `&p=${sp.p}` : ""}${sp.from ? `&from=${sp.from}&to=${sp.to ?? ""}` : ""}`}
            className={`rounded-full px-4 py-2 text-sm font-bold ${(k === "expenses") === isExp ? "bg-navy text-white" : "bg-mist text-navy hover:bg-line"}`}
          >
            {l}
          </Link>
        ))}
      </div>
      <form className="card mt-4 flex flex-wrap items-end gap-2 p-4 print:hidden">
        <input type="hidden" name="r" value={isExp ? "expenses" : "revenue"} />
        {sp.g && <input type="hidden" name="g" value={sp.g} />}
        <label className="field min-w-36 flex-1">
          <span>Period</span>
          <select name="p" defaultValue={sp.p ?? "this_month"} className="input">
            {PRESETS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>From (for &quot;Pick dates&quot;)</span>
          <input name="from" type="date" defaultValue={sp.from ?? R.cur.from} className="input" />
        </label>
        <label className="field">
          <span>To</span>
          <input name="to" type="date" defaultValue={sp.to ?? R.cur.to} className="input" />
        </label>
        {R.kind === "expenses" ? (
          <label className="field min-w-48 flex-1">
            <span>Category</span>
            <select name="cat" defaultValue={sp.cat ?? ""} className="input">
              <option value="">All categories</option>
              {R.groups.map((g) => (
                <optgroup key={g.group} label={g.group || "Categories"}>
                  {g.group && <option value={`#${g.group}`}>All of {g.group}</option>}
                  {g.items.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label className="field min-w-40">
              <span>Source</span>
              <select name="source" defaultValue={sp.source ?? ""} className="input">
                <option value="">All revenue</option>
                <option value="fee">Our fees on client files</option>
                <option value="income">Other income</option>
              </select>
            </label>
            <label className="field min-w-40">
              <span>Service</span>
              <select name="service" defaultValue={sp.service ?? ""} className="input">
                <option value="">All services</option>
                {ALL_SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {SERVICE_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <button className="btn-navy !py-2.5">Show</button>
      </form>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">
            {isExp ? "Expenses" : "Revenue"} in {R.cur.label}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{ngn(tot)}</p>
          <p className="mt-0.5 text-xs text-ink-2">
            {change(tot, R.prevTotal) === "new" ? `Nothing in ${R.prev.label}` : `${change(tot, R.prevTotal)} on ${R.prev.label} (${ngn(R.prevTotal)})`}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">At this pace, a month</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{ngn(pace)}</p>
          <p className="mt-0.5 text-xs text-ink-2">About {ngn(pace * 12)} a year</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">{G[grain]} change</p>
          <p className={`mt-1 text-2xl font-extrabold tabular-nums ${growth === null ? "" : growth >= 0 === !isExp ? "text-green" : "text-danger"}`}>
            {growth === null ? "–" : `${growth > 0 ? "+" : ""}${growth}%`}
          </p>
          <p className="mt-0.5 text-xs text-ink-2">
            {growth !== null ? `${last.label} against ${before.label}` : last && before ? `Nothing in ${before.label} to compare` : "Not enough data yet"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">{R.kind === "expenses" ? "Biggest category" : "Biggest service"}</p>
          {(() => {
            const top = R.kind === "expenses" ? R.byCategory[0] : R.byService[0];
            return (
              <>
                <p className="mt-1 text-lg font-extrabold">{top?.[0] ?? "–"}</p>
                <p className="text-xs text-ink-2 tabular-nums">{top ? ngn(top[1]) : ""}</p>
              </>
            );
          })()}
        </div>
      </div>

      <section className="card mt-4 p-5 print:break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">
            {G[grain]} {isExp ? "spending" : "revenue"} in {R.cur.label}
          </h2>
          <div className="flex rounded-full bg-mist p-1 print:hidden" role="group" aria-label="Show by">
            {(["day", "week", "month"] as const).map((g) => (
              <Link
                key={g}
                href={grainHref(g)}
                aria-current={g === grain ? "true" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${g === grain ? "bg-white text-navy shadow-sm" : "text-ink-2 hover:text-navy"}`}
              >
                {G[g]}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3">
          {series.some((p) => p.value) ? (
            <TrendChart
              points={series.map(({ label, short, value }) => ({ label, short, value }))}
              color={isExp ? "#0a1f3d" : "#00a65a"}
              label={`${G[grain]} ${isExp ? "spending" : "revenue"}`}
            />
          ) : (
            <p className="py-10 text-center text-sm text-ink-2">Nothing in {R.cur.label} yet. Try a longer period.</p>
          )}
        </div>
        <details className="mt-2 text-sm print:hidden">
          <summary className="cursor-pointer font-bold text-sea">Show as a table</summary>
          <table className="mt-2 w-full max-w-md text-sm">
            <tbody>
              {series.map((p) => (
                <tr key={p.from} className="border-t border-line">
                  <td className="py-1.5">{p.label}</td>
                  <td className="py-1.5 text-right tabular-nums">{ngn(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 print:block print:space-y-4">
        {R.kind === "expenses" ? (
          <>
            <Bars title="Where the money goes: by group" rows={R.byGroup} total={tot} />
            <Bars title="Where the money goes: by category" rows={R.byCategory.slice(0, 12)} total={tot} />
          </>
        ) : (
          <>
            <Bars title="By source" rows={R.bySource} total={tot} />
            <Bars title="By service" rows={R.byService} total={tot} />
          </>
        )}
      </div>

      <section className="card mt-4 p-5">
        <h2 className="text-lg font-extrabold">All entries</h2>
        <div className="mt-3 overflow-x-auto">
          {R.kind === "expenses" ? (
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-2 uppercase">
                  <th className="py-2 font-bold">Date</th>
                  <th className="py-2 font-bold">Category</th>
                  <th className="py-2 font-bold">What it was for</th>
                  <th className="py-2 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {R.lines.map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="py-2 whitespace-nowrap">{date(e.spent_on)}</td>
                    <td className="py-2">{e.category}</td>
                    <td className="py-2">
                      {e.description}
                      {e.reference && <span className="text-xs text-ink-2"> · {e.reference}</span>}
                    </td>
                    <td className="py-2 text-right tabular-nums">{ngn(Number(e.amount_ngn))}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-navy/20 font-extrabold">
                  <td className="py-2" colSpan={3}>
                    Total
                  </td>
                  <td className="py-2 text-right tabular-nums">{ngn(tot)}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-2 uppercase">
                  <th className="py-2 font-bold">Date</th>
                  <th className="py-2 font-bold">From</th>
                  <th className="py-2 font-bold">Service</th>
                  <th className="py-2 font-bold">Detail</th>
                  <th className="py-2 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {R.lines.map((l, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-2 whitespace-nowrap">{date(l.date)}</td>
                    <td className="py-2">
                      {l.fileId ? (
                        <Link href={`/admin/shipments/${l.fileId}`} className="font-bold text-sea underline print:no-underline">
                          {l.fileRef}
                        </Link>
                      ) : (
                        "Other income"
                      )}
                      {l.client && <span className="block text-xs text-ink-2">{l.client}</span>}
                    </td>
                    <td className="py-2">{l.service ? SERVICE_LABEL[l.service as (typeof ALL_SERVICES)[number]] : "–"}</td>
                    <td className="py-2">{l.source === "fee" ? `Our fee from: ${l.label}` : l.label}</td>
                    <td className="py-2 text-right tabular-nums">{ngn(l.amount)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-navy/20 font-extrabold">
                  <td className="py-2" colSpan={4}>
                    Total
                  </td>
                  <td className="py-2 text-right tabular-nums">{ngn(tot)}</td>
                </tr>
              </tbody>
            </table>
          )}
          {R.lines.length === 0 && <p className="mt-2 text-sm text-ink-2">Nothing matches in {R.cur.label}.</p>}
        </div>
      </section>
    </div>
  );
}
