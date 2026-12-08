import { addBankLineAction, closePeriodAction, importBankAction, matchBankLineAction, reopenPeriodAction } from "@/app/actions/controls";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { getGovernance } from "@/lib/governance";
import { allMonths, reconciliationFor, thisMonth } from "@/lib/money";

export const metadata = { title: "Staff · Bank & month close" };

export default async function BankPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requirePerm("finance.view", "/admin/finance/bank");
  const sp = await searchParams;
  const months = (await allMonths()).filter((m) => m <= thisMonth());
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : months.at(-1) ?? thisMonth();
  const [rec, periods, gov, payments, refunds, actuals, expenses, liabilities, dists] = await Promise.all([
    reconciliationFor(month),
    db.list("periods"),
    getGovernance(),
    db.list("payments"),
    db.list("refunds"),
    db.list("cost_actuals"),
    db.list("expenses"),
    db.list("liabilities"),
    db.list("distributions"),
  ]);
  const closed = periods.find((p) => p.id === month)?.status === "closed";
  const inM = (d?: string | null) => !!d && d.slice(0, 7) === month;
  // Records a line can be matched to (money in: client payments; money out: everything else).
  const inOpts = payments.filter((p) => p.status === "paid" && inM(p.paid_at)).map((p) => ({ v: `payment:${p.id}`, l: `${p.reference} · ${p.label} · ${ngn(p.amount_ngn)}` }));
  const outOpts = [
    ...refunds.filter((r) => r.status === "paid" && inM(r.paid_at)).map((r) => ({ v: `refund:${r.id}`, l: `Refund ${r.reference ?? ""} · ${ngn(r.amount_ngn)}` })),
    ...actuals.filter((x) => x.status === "approved" && inM(x.supplier_paid_at)).map((x) => ({ v: `supplier:${x.id}`, l: `Supplier ${x.supplier || x.line_key} · ${ngn(x.amount_ngn)}` })),
    ...expenses.filter((e) => e.status === "active" && e.approval === "approved" && e.kind === "expense" && inM(e.spent_on)).map((e) => ({ v: `expense:${e.id}`, l: `${e.category}: ${e.description} · ${ngn(e.amount_ngn)}` })),
    ...liabilities.filter((l) => l.status === "paid" && inM(l.paid_at)).map((l) => ({ v: `liability:${l.id}`, l: `${l.kind}: ${l.description} · ${ngn(l.amount_ngn)}` })),
    ...dists.filter((d) => d.status === "paid" && inM(d.paid_at)).map((d) => ({ v: `distribution:${d.id}`, l: `Distribution · ${ngn(d.total_ngn)}` })),
  ];
  const label = (k: string | null, id: string | null) => {
    const o = [...inOpts, ...outOpts].find((x) => x.v === `${k}:${id}`);
    return o?.l ?? (k ? `${k}${id ? "" : ""}` : "");
  };
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Bank &amp; month close</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Every month, each line on the bank and Paystack statements is matched to a record in the portal, and every payment recorded in the portal must appear on the statement. A month can
        only be closed when both are true. Once closed, its figures are locked and its profit share can be distributed. Reopening a month needs both founders.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {gov.bank_accounts.map((b) => (
          <span key={b.name} className="rounded-full bg-mist px-3 py-1 text-xs font-bold">
            {b.name}: {b.bank}
            {b.number_last4 ? ` ····${b.number_last4}` : ""}
          </span>
        ))}
      </div>

      <form className="mt-5 flex flex-wrap items-center gap-2">
        <label className="text-sm font-bold">Month</label>
        <select name="m" defaultValue={month} className="input !w-auto">
          {[...months].reverse().map((m) => (
            <option key={m} value={m}>
              {m}
              {periods.find((p) => p.id === m)?.status === "closed" ? " (closed)" : ""}
            </option>
          ))}
        </select>
        <button className="btn-ghost !py-2">Show</button>
      </form>

      <div className={`mt-4 rounded-2xl px-5 py-4 ${closed ? "bg-mist" : rec.ok ? "bg-green/10" : "bg-amber/25"}`}>
        <p className="text-lg font-extrabold">
          {closed ? `${month} is closed.` : rec.ok ? `${month} is reconciled and can be closed.` : `${month} is not reconciled yet.`}
        </p>
        <p className="text-sm">
          {rec.lines.length} statement line(s), {rec.unmatched.length} unmatched; {rec.missing.length} portal payment(s) with no bank line.
        </p>
        {!closed && month < thisMonth() && (
          <ActionForm action={closePeriodAction} submit={`Close ${month}`} btn="btn-primary !py-2" className="mt-2">
            <input type="hidden" name="month" value={month} />
          </ActionForm>
        )}
        {closed && (
          <ActionForm action={reopenPeriodAction} submit="Ask to reopen (both founders)" btn="btn-ghost !py-2" className="mt-2">
            <input type="hidden" name="month" value={month} />
            <input name="reason" className="input" placeholder="Why it must be reopened" />
          </ActionForm>
        )}
      </div>

      {!closed && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="text-lg font-extrabold">Add a statement line</h2>
            <ActionForm action={addBankLineAction} submit="Add line" btn="btn-navy !py-2" className="mt-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <input name="date" type="date" className="input" />
                <select name="account" className="input">
                  {gov.bank_accounts.map((b) => (
                    <option key={b.name}>{b.name}</option>
                  ))}
                  <option>Paystack</option>
                </select>
                <select name="direction" className="input">
                  <option value="in">Money in</option>
                  <option value="out">Money out</option>
                </select>
                <input name="amount" className="input" inputMode="numeric" placeholder="Amount ₦" />
              </div>
              <input name="description" className="input" placeholder="Description on the statement" />
              <input name="reference" className="input" placeholder="Reference" />
            </ActionForm>
          </section>
          <section className="card p-5">
            <h2 className="text-lg font-extrabold">Paste a statement</h2>
            <p className="text-sm text-ink-2">One line per row: date, description, reference, amount (negative for money out). Lines already added are skipped.</p>
            <ActionForm action={importBankAction} submit="Import" btn="btn-navy !py-2" className="mt-2">
              <select name="account" className="input">
                {gov.bank_accounts.map((b) => (
                  <option key={b.name}>{b.name}</option>
                ))}
                <option>Paystack</option>
              </select>
              <textarea name="csv" rows={5} className="input font-mono text-xs" placeholder={`${month}-03, Paystack settlement, PSK-123, 450000\n${month}-04, Port charges, TRF-88, -120000`} />
            </ActionForm>
          </section>
        </div>
      )}

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Statement lines for {month}</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {rec.lines.map((l) => (
            <li key={l.id} className={`rounded-xl px-3 py-2 ${l.matched_kind ? "bg-mist" : "bg-amber/20"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span>
                  {date(l.date)} · {l.account} · {l.description} {l.reference && <span className="text-xs text-ink-2">({l.reference})</span>}
                </span>
                <b className={l.amount_ngn < 0 ? "text-danger" : "text-green"}>{ngn(l.amount_ngn)}</b>
              </div>
              {l.matched_kind ? (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    Matched: {label(l.matched_kind, l.matched_id)} {l.match_note && `· ${l.match_note}`}
                  </span>
                  {!closed && (
                    <ActionForm action={matchBankLineAction} submit="Unmatch" btn="btn-ghost !py-1 text-xs">
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="unmatch" value="1" />
                    </ActionForm>
                  )}
                </div>
              ) : (
                !closed && (
                  <ActionForm action={matchBankLineAction} submit="Match" btn="btn-primary !py-1.5 text-sm" className="mt-1">
                    <input type="hidden" name="id" value={l.id} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select name="target" className="input" defaultValue="">
                        <option value="">What is this?</option>
                        {(l.amount_ngn >= 0 ? inOpts : outOpts).map((o) => (
                          <option key={o.v} value={o.v}>
                            {o.l}
                          </option>
                        ))}
                        <option value="other:">Something else (explain)</option>
                      </select>
                      <input name="note" className="input" placeholder="Note (needed for 'something else')" />
                    </div>
                  </ActionForm>
                )
              )}
            </li>
          ))}
          {!rec.lines.length && <li className="text-ink-2">No statement lines for this month yet.</li>}
        </ul>
      </section>

      {rec.missing.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="text-lg font-extrabold">Recorded in the portal, not yet on a statement</h2>
          <p className="text-sm text-ink-2">Each of these must be found on the bank or Paystack statement before the month can close.</p>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {rec.missing.map((m) => (
              <li key={`${m.kind}:${m.id}`} className="flex justify-between gap-2 rounded-xl bg-amber/20 px-3 py-2">
                <span>
                  {date(m.date)} · {m.label}
                </span>
                <b>{ngn(m.amount)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
