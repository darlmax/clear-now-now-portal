import Link from "next/link";
import { addLiabilityAction, markDistributionPaidAction, proposeDistributionAction, proposeLoanAction, settleLiabilityAction } from "@/app/actions/controls";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { getGovernance } from "@/lib/governance";
import { moneyPosition, monthlyShares } from "@/lib/money";
import { profitAndLoss } from "@/lib/pnl";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Staff · Money position" };

function Row({ label, value, minus, strong, note }: { label: string; value: number; minus?: boolean; strong?: boolean; note?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 border-t border-line px-4 py-2.5 first:border-t-0 ${strong ? "bg-navy text-white" : ""}`}>
      <span className={strong ? "font-extrabold" : ""}>
        {minus && <span className="mr-1 text-xs font-bold text-ink-2">less</span>}
        {label}
        {note && <span className={`block text-xs ${strong ? "text-white/70" : "text-ink-2"}`}>{note}</span>}
      </span>
      <span className={`font-extrabold tabular-nums ${strong ? "text-[#2BD38A]" : ""}`}>{ngn(value)}</span>
    </div>
  );
}

export default async function MoneyPage() {
  const me = await requirePerm("finance.view", "/admin/finance/money");
  const [mp, liabilities, dists, gov, shares, rule, pnl] = await Promise.all([
    moneyPosition(),
    db.list("liabilities", { order: ["created_at", "desc"] }),
    db.list("distributions", { order: ["created_at", "desc"] }),
    getGovernance(),
    monthlyShares(),
    getConfig("revenue_rule"),
    profitAndLoss([]),
  ]);
  const open = liabilities.filter((l) => l.status === "open");
  const margins = [...pnl.margins].sort((a, b) => (a.margin < b.margin ? -1 : 1));
  const bySvc = Object.entries(
    pnl.margins.reduce<Record<string, { n: number; fee: number; margin: number }>>((o, m) => {
      const k = m.service;
      o[k] = { n: (o[k]?.n ?? 0) + 1, fee: (o[k]?.fee ?? 0) + m.fee, margin: (o[k]?.margin ?? 0) + m.margin };
      return o;
    }, {}),
  );
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Money position</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Cash received is not the same as revenue earned, and profit is not the same as cash that can be shared. This page keeps them apart: client money first, then what we owe, then tax and the
        part kept in the business. Only what is left, from closed and reconciled months, can be distributed, and only with both founders&apos; approval.
      </p>
      {gov.payouts_frozen && <p className="mt-4 rounded-xl bg-danger/10 px-4 py-3 font-bold text-danger">Payouts are frozen. {gov.frozen_note}</p>}
      {mp.bankLines === 0 && (
        <p className="mt-4 rounded-xl bg-amber/30 px-4 py-3 text-sm font-semibold">
          No bank statement lines yet, so cash shows as nil and nothing can be distributed. Add the statement on{" "}
          <Link href="/admin/finance/bank" className="underline">
            Bank &amp; month close
          </Link>
          .
        </p>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="card overflow-hidden">
          <h2 className="px-4 pt-4 pb-2 text-lg font-extrabold">From cash to what can be shared</h2>
          <Row label="Cash at bank and Paystack (from the reconciled statement)" value={mp.cash} note={mp.unmatched ? `${mp.unmatched} statement line(s) not yet matched` : "All statement lines matched"} />
          <Row minus label="Client money we must keep" value={mp.reservedForClients} note={`Held for Customs and suppliers ${ngn(mp.customerFunds)}; owed to suppliers ${ngn(mp.supplierOwed)}; refunds and savings owed ${ngn(mp.refundsOwed)}`} />
          <Row minus label="Unearned service fees" value={mp.unearned} note="Our fee received on files not yet delivered" />
          <Row minus label="Chargebacks" value={mp.chargebacks} />
          <Row minus label="Bills received, loans and other amounts owed" value={mp.accrued} />
          <Row minus label="Tax set aside" value={mp.taxReserve} note={`Provision ${ngn(mp.taxProvision)} less tax paid ${ngn(mp.taxPaid)}`} />
          <Row minus label="Kept in the business (retention)" value={mp.retained} />
          <Row label="Free cash" value={mp.freeCash} />
          <Row label="Partners' share of closed months, not yet paid out" value={mp.entitlementLeft} note={`${ngn(mp.entitlementClosed)} earned in closed months, ${ngn(mp.distributed)} already distributed or proposed`} />
          <Row strong label="Available to distribute now" value={mp.available} note="The lower of free cash and the partners' unpaid share" />
        </section>
        <div className="flex flex-col gap-4">
          <section className="card p-5">
            <h2 className="text-lg font-extrabold">Distributions</h2>
            <p className="mt-1 text-sm text-ink-2">Order: tax first, then retention, then partners. Each payout needs both founders; the finance officer can never approve one.</p>
            {(can(me.role, "pnl.view") || me.role === "finance") && (
              <ActionForm action={proposeDistributionAction} submit={`Propose a payout of ${ngn(mp.available)}`} btn="btn-primary !py-2" className="mt-3">
                <input name="reason" className="input" placeholder="Note for the other founder (optional)" />
              </ActionForm>
            )}
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {dists.map((d) => (
                <li key={d.id} className="rounded-xl bg-mist px-3 py-2">
                  <b>{ngn(d.total_ngn)}</b> for {d.period_from} to {d.period_to} · <span className="font-bold">{d.status}</span>
                  <span className="block text-xs text-ink-2">{d.lines.map((l) => `${l.name} ${ngn(l.amount)}`).join(" · ")}</span>
                  {d.status === "approved" && (
                    <ActionForm action={markDistributionPaidAction} submit="Mark paid" btn="btn-ghost !py-1.5 text-sm" className="mt-1">
                      <input type="hidden" name="id" value={d.id} />
                      <input name="reference" className="input" placeholder="Bank reference" />
                    </ActionForm>
                  )}
                  {d.paid_ref && <span className="block text-xs">Paid {date(d.paid_at)}, ref {d.paid_ref}</span>}
                </li>
              ))}
              {!dists.length && <li className="text-ink-2">None yet.</li>}
            </ul>
          </section>
          <section className="card p-5">
            <h2 className="text-lg font-extrabold">Revenue rule</h2>
            <p className="mt-1 text-sm">
              Our fee counts as revenue <b>{rule.basis === "cash" ? "when the client pays" : "when the file is delivered or released"}</b>.{" "}
              {rule.confirmed_by_accountant ? "Confirmed by the accountant." : "Waiting for the accountant to confirm (and to confirm we act as agent for duty, freight and port charges)."}
            </p>
            <Link href="/admin/governance#revenue" className="mt-2 inline-block text-sm font-bold text-sea underline">
              Change it (both founders)
            </Link>
          </section>
        </div>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Amounts we owe: tax, bills, chargebacks, loans</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <ActionForm action={addLiabilityAction} submit="Record it" btn="btn-navy !py-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <select name="kind" className="input" defaultValue="accrued">
                <option value="accrued">Bill received, not yet paid</option>
                <option value="tax">Tax owed</option>
                <option value="chargeback">Chargeback</option>
                <option value="other">Other</option>
              </select>
              <input name="amount" className="input" inputMode="numeric" placeholder="Amount ₦" />
            </div>
            <input name="description" className="input" placeholder="What it is, and who it is owed to" />
            <div className="grid gap-2 sm:grid-cols-2">
              <input name="due_on" type="date" className="input" />
              <input name="payment_ref" className="input" placeholder="Payment reference (chargebacks)" />
            </div>
          </ActionForm>
          <ActionForm action={proposeLoanAction} submit="Propose the loan (both founders)" btn="btn-ghost !py-2">
            <p className="text-sm text-ink-2">Loans and borrowing need both founders.</p>
            <input name="description" className="input" placeholder="Lender and purpose" />
            <div className="grid gap-2 sm:grid-cols-2">
              <input name="amount" className="input" inputMode="numeric" placeholder="Amount ₦" />
              <input name="due_on" type="date" className="input" />
            </div>
          </ActionForm>
        </div>
        <ul className="mt-4 flex flex-col gap-2 text-sm">
          {open.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist px-3 py-2">
              <span>
                <b>{ngn(l.amount_ngn)}</b> · {l.kind} · {l.description}
                {l.due_on ? ` · due ${date(l.due_on)}` : ""}
              </span>
              <ActionForm action={settleLiabilityAction} submit="Mark paid" btn="btn-ghost !py-1.5 text-sm" className="!flex-row items-center">
                <input type="hidden" name="id" value={l.id} />
                <input name="reference" className="input !py-1.5" placeholder="Bank reference" />
              </ActionForm>
            </li>
          ))}
          {!open.length && <li className="text-ink-2">Nothing owed is recorded.</li>}
        </ul>
      </section>

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Margin per shipment</h2>
        <p className="mt-1 text-sm text-ink-2">Our fee, less what we absorbed on the file, less running costs tagged to it (tag a cost to a file when you add an expense).</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {bySvc.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-mist px-3 py-2 text-sm">
              <b>{SERVICE_LABEL[k as keyof typeof SERVICE_LABEL]}</b>
              <span className="block">
                {v.n} files · fee {ngn(v.fee)} · margin {ngn(v.margin)} ({v.fee ? Math.round((v.margin / v.fee) * 100) : 0}%)
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 uppercase">
                <th className="py-2">File</th>
                <th>Service</th>
                <th className="text-right">Fee</th>
                <th className="text-right">Absorbed</th>
                <th className="text-right">Costs tagged</th>
                <th className="text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {margins.slice(0, 40).map((m) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="py-2">
                    <Link href={`/admin/shipments/${m.id}`} className="font-bold text-sea underline">
                      {m.ref}
                    </Link>{" "}
                    <span className="text-xs text-ink-2">{m.client}</span>
                  </td>
                  <td className="text-xs">{SERVICE_LABEL[m.service]}</td>
                  <td className="text-right">{ngn(m.fee)}</td>
                  <td className="text-right">{m.absorbed ? ngn(m.absorbed) : "—"}</td>
                  <td className="text-right">{m.tagged ? ngn(m.tagged) : "—"}</td>
                  <td className={`text-right font-bold ${m.margin < 0 ? "text-danger" : ""}`}>{ngn(m.margin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Month by month: tax, then retention, then partners</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 uppercase">
                <th className="py-2">Month</th>
                <th className="text-right">Net profit</th>
                <th className="text-right">Tax</th>
                <th className="text-right">Kept</th>
                <th className="text-right">Partners</th>
                <th className="pl-4">Split from</th>
                <th>Month</th>
              </tr>
            </thead>
            <tbody>
              {shares
                .slice(-12)
                .reverse()
                .map((s) => (
                  <tr key={s.month} className="border-t border-line">
                    <td className="py-2 font-bold">{s.month}</td>
                    <td className="text-right">{ngn(s.net)}</td>
                    <td className="text-right">{ngn(s.tax)}</td>
                    <td className="text-right">{ngn(s.retained)}</td>
                    <td className="text-right">{ngn(s.distributable)}</td>
                    <td className="pl-4 text-xs">{s.version === "2000-01" ? "Original" : s.version}</td>
                    <td className="text-xs font-bold">{s.closed ? "Closed" : "Open"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
