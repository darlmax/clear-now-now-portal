import Link from "next/link";
import { addEntryAction, voidEntryAction } from "@/app/actions/pnl";
import { ActionForm } from "@/components/AdminControls";
import { FinanceHead, financeTabs, type PeriodSP } from "@/components/FinanceParts";
import { getUser, requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { periods } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { groupCategories } from "@/lib/expense-categories";
import { ExpenseCategoriesEditor } from "@/components/ExpenseCategoriesEditor";
import { fileHref } from "@/lib/storage";

export const metadata = { title: "Staff · Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<PeriodSP> }) {
  const sp = await searchParams;
  const u = await getUser();
  const me = await requirePerm(u && can(u.role, "expenses.record") ? "expenses.record" : "pnl.view", "/admin/finance/expenses");
  const { cur } = periods(sp.p, sp.from, sp.to);
  const [entries, ps, profiles] = await Promise.all([db.list("expenses", { order: ["spent_on", "desc"] }), getConfig("profit_share"), db.list("profiles")]);
  const canRecord = can(me.role, "expenses.record");
  const inPeriod = entries.filter((e) => e.spent_on >= cur.from && e.spent_on <= cur.to);
  const live = inPeriod.filter((e) => e.status === "active");
  const spent = live.filter((e) => e.kind === "expense");
  const byCat = Object.entries(spent.reduce<Record<string, number>>((a, e) => ({ ...a, [e.category]: (a[e.category] ?? 0) + Number(e.amount_ngn) }), {})).sort(
    (a, b) => b[1] - a[1],
  );
  const total = spent.reduce((a, e) => a + Number(e.amount_ngn), 0);
  const income = live.filter((e) => e.kind === "income").reduce((a, e) => a + Number(e.amount_ngn), 0);
  const who = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? "";
  const today = new Date().toISOString().slice(0, 10);
  const tabs = financeTabs((p) => can(me.role, p));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <FinanceHead
        here="/admin/finance/expenses"
        title="Expenses"
        intro="What it costs to run the business: rent, salaries, data, fuel, bank charges and more. These are the running costs on Profit & Loss. Client duty and freight are not expenses here."
        sp={sp}
        cur={cur}
        allowed={tabs}
      />
      <div className="mt-4 flex flex-wrap gap-2 print:hidden">
        {canRecord && (
          <a href="#add" className="btn-primary inline-flex !py-2.5">
            + Add expense
          </a>
        )}
        <Link href="/admin/finance/reports?r=expenses" className="btn-ghost inline-flex !py-2.5">
          Expense report and charts
        </Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">Expenses in {cur.label}</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{ngn(total)}</p>
          <p className="mt-0.5 text-xs text-ink-2">{spent.length} entries</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">Biggest category</p>
          <p className="mt-1 text-lg font-extrabold">{byCat[0]?.[0] ?? "–"}</p>
          <p className="mt-0.5 text-xs text-ink-2 tabular-nums">{byCat[0] ? ngn(byCat[0][1]) : ""}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">Other income</p>
          <p className="mt-1 text-2xl font-extrabold text-green tabular-nums">{ngn(income)}</p>
        </div>
      </div>
      {byCat.length > 0 && (
        <div className="card mt-4 p-5">
          <h2 className="text-lg font-extrabold">By category</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {byCat.map(([c, v]) => (
              <li key={c} className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] items-center gap-3">
                <span className="truncate">{c}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-mist">
                  <span className="block h-full rounded-full bg-navy" style={{ width: `${(v / (byCat[0][1] || 1)) * 100}%` }} />
                </span>
                <b className="tabular-nums">{ngn(v)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      <section id="add" className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] print:block">
        {canRecord && (
          <div className="card p-5 print:hidden">
            <h2 className="text-xl font-extrabold">Add expense</h2>
            <p className="mt-1 text-sm text-ink-2">
              Rent, salaries, data, fuel, bank charges and the like. Pick &quot;Other income&quot; for money we earn outside a client file, such as an insurer&apos;s commission.
            </p>
            <ActionForm action={addEntryAction} submit="Add expense" className="mt-3">
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="kind" value="expense" defaultChecked /> Expense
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
                  {groupCategories(ps.categories).map((g) =>
                    g.group ? (
                      <optgroup key={g.group} label={g.group}>
                        {g.items.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </optgroup>
                    ) : (
                      g.items.map((c) => <option key={c}>{c}</option>)
                    ),
                  )}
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
            <details className="mt-5 border-t border-line pt-4">
              <summary className="cursor-pointer text-sm font-bold text-sea">Manage categories ({groupCategories(ps.categories).reduce((a, g) => a + g.items.length, 0)})</summary>
              <div className="mt-3">
                <ExpenseCategoriesEditor value={ps.categories} />
              </div>
            </details>
          </div>
        )}
        <div className={`card p-5 ${canRecord ? "" : "lg:col-span-2"}`}>
          <h2 className="text-xl font-extrabold">Expenses and other income in {cur.label}</h2>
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
