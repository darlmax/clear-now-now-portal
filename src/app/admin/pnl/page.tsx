import Link from "next/link";
import { addEntryAction, voidEntryAction } from "@/app/actions/pnl";
import { ActionForm } from "@/components/AdminControls";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { ProfitShareEditor } from "@/components/ProfitShareEditor";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { lastMonths, periods, PRESETS, profitAndLoss, shareOut, type Statement } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { fileHref } from "@/lib/storage";

export const metadata = { title: "Staff · Profit & loss" };

type SP = { p?: string; from?: string; to?: string };

const change = (a: number, b: number) => {
  if (!b) return a ? "new" : "–";
  const pct = Math.round(((a - b) / Math.abs(b)) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
};
const tone = (n: number) => (n < 0 ? "text-danger" : "");

function Tile({ label, value, prev, prevLabel, good = true }: { label: string; value: number; prev: number; prevLabel: string; good?: boolean }) {
  const up = value >= prev;
  const ch = change(value, prev);
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${tone(value)}`}>{ngn(value)}</p>
      <p className={`mt-0.5 text-xs font-semibold ${ch === "–" ? "text-ink-2" : up === good ? "text-green" : "text-danger"}`}>
        {ch === "–" ? "No change" : ch === "new" ? `Nothing in ${prevLabel}` : `${ch} on ${prevLabel}`}
      </p>
    </div>
  );
}

function Row({ label, a, b, strong, sub, neg }: { label: React.ReactNode; a: number; b: number; strong?: boolean; sub?: boolean; neg?: boolean }) {
  return (
    <tr className={strong ? "border-t-2 border-navy/20 font-extrabold" : "border-t border-line"}>
      <td className={`py-2 pr-3 ${sub ? "pl-4 text-ink-2" : ""}`}>{label}</td>
      <td className={`py-2 text-right tabular-nums ${tone(a)}`}>{neg && a ? `(${ngn(a)})` : ngn(a)}</td>
      <td className={`py-2 text-right tabular-nums text-ink-2 ${tone(b)}`}>{neg && b ? `(${ngn(b)})` : ngn(b)}</td>
      <td className="hidden py-2 text-right text-xs text-ink-2 tabular-nums sm:table-cell">{change(a, b)}</td>
    </tr>
  );
}

export default async function PnlPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requirePerm("pnl.view", "/admin/pnl");
  const { cur, prev } = periods(sp.p, sp.from, sp.to);
  const months = lastMonths(6);
  const [{ statements, entries }, ps, profiles] = await Promise.all([profitAndLoss([cur, prev, ...months]), getConfig("profit_share"), db.list("profiles")]);
  const [A, B] = statements;
  const monthly = statements.slice(2);
  const share = shareOut(A.netProfit, ps);
  const canRecord = can(me.role, "expenses.record");
  const canShare = can(me.role, "profitshare.manage");
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const inPeriod = entries.filter((e) => e.spent_on >= cur.from && e.spent_on <= cur.to);
  const who = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? "";
  const cats = (k: "costsBy" | "otherIncomeBy") => Array.from(new Set([...Object.keys(A[k]), ...Object.keys(B[k])])).sort((x, y) => (A[k][y] ?? 0) - (A[k][x] ?? 0));
  const today = new Date().toISOString().slice(0, 10);
  const margin = (s: Statement) => (s.revenue ? `${Math.round((s.netProfit / s.revenue) * 100)}%` : "–");
  const placeholder = ps.partners.some((p) => p.name.includes("[to confirm]"));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="mb-4 hidden items-center justify-between border-b-2 border-green pb-3 print:flex">
        <Logo size={30} />
        <p className="text-sm text-ink-2">
          Profit and loss · {cur.label} · printed {date(new Date().toISOString())}
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Profit &amp; loss</h1>
          <p className="mt-1 max-w-3xl text-ink-2">
            Revenue is our fee, counted when the client&apos;s payment comes in. Duty, freight, port and delivery money passes through to others and is never our income. Running
            costs are entered below.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          {can(me.role, "finance.export") && (
            <a href={`/admin/pnl/export${qs ? `?${qs}` : ""}`} className="btn-ghost !py-2 text-sm">
              Download for Excel
            </a>
          )}
          <PrintButton />
        </div>
      </div>

      <form className="card mt-5 flex flex-wrap items-end gap-2 p-4 print:hidden">
        <label className="field min-w-40 flex-1">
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
          <input name="from" type="date" defaultValue={sp.from ?? cur.from} className="input" />
        </label>
        <label className="field">
          <span>To</span>
          <input name="to" type="date" defaultValue={sp.to ?? cur.to} className="input" />
        </label>
        <button className="btn-navy !py-2.5">Show</button>
      </form>

      <p className="mt-5 text-sm font-semibold text-ink-2">
        {cur.label} <span className="font-normal">compared with {prev.label}</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile prevLabel={prev.label} label="Revenue" value={A.revenue} prev={B.revenue} />
        <Tile prevLabel={prev.label} label="Gross profit" value={A.grossProfit} prev={B.grossProfit} />
        <Tile prevLabel={prev.label} label="Running costs" value={A.costs} prev={B.costs} good={false} />
        <Tile prevLabel={prev.label} label="Net profit" value={A.netProfit} prev={B.netProfit} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] print:block">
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

        <section className="card p-5 print:mt-6 print:break-inside-avoid">
          <h2 className="text-xl font-extrabold">Profit share</h2>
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

      <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] print:block">
        {canRecord && (
          <div className="card p-5 print:hidden">
            <h2 className="text-xl font-extrabold">Record a cost or income</h2>
            <p className="mt-1 text-sm text-ink-2">
              Rent, salaries, data, fuel, bank charges and the like. Other income is money we earn outside a client file, such as an insurer&apos;s commission.
            </p>
            <ActionForm action={addEntryAction} submit="Save" className="mt-3">
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="kind" value="expense" defaultChecked /> Running cost
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="kind" value="income" /> Other income
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="field">
                  <span>Date</span>
                  <input name="spent_on" type="date" defaultValue={today} className="input" required />
                </label>
                <label className="field">
                  <span>Amount (₦)</span>
                  <input name="amount" inputMode="decimal" className="input" placeholder="150,000" required />
                </label>
              </div>
              <label className="field">
                <span>Category</span>
                <select name="category" className="input">
                  {ps.categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>What it was for</span>
                <input name="description" className="input" placeholder="Office rent, December" required />
              </label>
              <label className="field">
                <span>Bank or receipt reference (optional)</span>
                <input name="reference" className="input" />
              </label>
              <label className="field">
                <span>Receipt (optional, PDF or photo)</span>
                <input name="file" type="file" accept="application/pdf,image/*" className="text-sm" />
              </label>
            </ActionForm>
          </div>
        )}
        <div className={`card p-5 ${canRecord ? "" : "lg:col-span-2"}`}>
          <h2 className="text-xl font-extrabold">Costs and other income in {cur.label}</h2>
          {inPeriod.length === 0 ? (
            <p className="mt-3 text-sm text-ink-2">Nothing recorded for this period.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {inPeriod.map((e) => {
                const href = fileHref(e.receipt_path);
                const off = e.status === "void";
                return (
                  <li key={e.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className={off ? "text-ink-2 line-through" : ""}>
                        <p className="font-bold">{e.description}</p>
                        <p className="text-xs text-ink-2">
                          {date(e.spent_on)} · {e.kind === "income" ? "Other income" : e.category}
                          {e.reference && ` · ref ${e.reference}`} · by {who(e.created_by)}
                        </p>
                      </div>
                      <p className={`font-extrabold tabular-nums ${off ? "text-ink-2 line-through" : e.kind === "income" ? "text-green" : ""}`}>
                        {e.kind === "income" ? "+" : "−"}
                        {ngn(e.amount_ngn)}
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                      {href && (
                        <a href={href} className="font-bold text-sea underline" target="_blank" rel="noreferrer">
                          Receipt
                        </a>
                      )}
                      {off && (
                        <span className="text-danger">
                          Cancelled by {who(e.voided_by)}: {e.void_reason}
                        </span>
                      )}
                      {!off && canRecord && (
                        <details className="print:hidden">
                          <summary className="cursor-pointer font-bold text-ink-2">Cancel this entry</summary>
                          <ActionForm action={voidEntryAction} submit="Cancel entry" btn="btn-ghost !py-1.5 text-xs" className="mt-2">
                            <input type="hidden" name="id" value={e.id} />
                            <input name="reason" className="input" placeholder="Why, e.g. entered twice" required />
                          </ActionForm>
                        </details>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-ink-2">
            Entries are never deleted: a cancelled one stays struck through, and every change is in the{" "}
            <Link href="/admin/audit" className="underline">
              audit log
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
