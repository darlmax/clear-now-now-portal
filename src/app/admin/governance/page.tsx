import Link from "next/link";
import { freezePayoutsAction, reconcileEmergencyAction, saveGovernanceAction, saveRevenueRuleAction } from "@/app/actions/controls";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { isSuperadminEmail } from "@/lib/config";
import { db } from "@/lib/db";
import { dateTime, ngn, nowMs } from "@/lib/format";
import { getGovernance, govOf, isFounder } from "@/lib/governance";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Staff · Founders' controls" };

const RULES: [string, string][] = [
  ["Budgeted running costs up to the limit", "Either founder"],
  ["Costs above the limit", "Both founders"],
  ["Several smaller costs that together pass the limit (split payments)", "Both founders"],
  ["Refunds to clients", "Both founders"],
  ["Customs, port and supplier payments", "Both founders"],
  ["Founders' salaries, allowances and benefits", "Both founders"],
  ["Loans and borrowing", "Both founders"],
  ["Profit distributions", "Both founders, from closed months only"],
  ["Profit shares, roles, staff access, banking details", "Both founders"],
  ["Changing these rules", "Both founders"],
  ["Emergency payment when one founder can't be reached", "The other founder plus the finance officer, up to the emergency cap, with evidence"],
];

export default async function GovernancePage() {
  const me = await requirePerm("audit.view", "/admin/governance");
  const [gov, profiles, approvals, rule, creds] = await Promise.all([getGovernance(), db.list("profiles"), db.list("approvals", { order: ["created_at", "desc"] }), getConfig("revenue_rule"), db.list("credentials")]);
  const mfaOn = new Set(creds.filter((c) => c.mfa_enabled).map((c) => c.id));
  const staff = profiles.filter((p) => p.role !== "customer");
  const founders = staff.filter((p) => isFounder(p) && p.active);
  const officer = staff.find((p) => p.id === gov.finance_officer_id);
  const emergencies = approvals.filter((a) => govOf(a)?.emergency);
  const pendingFounder = approvals.filter((a) => a.status === "pending" && govOf(a));
  const founder = isFounder(me);
  const now = nowMs();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Founders&apos; controls</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        The two founders have equal rights. Neither can change the other&apos;s access, role, profit share or banking details alone, and money above the agreed limit always needs both. Every
        request, signature and change is kept in the audit log.
      </p>
      {founders.length < 2 && (
        <p className="mt-4 rounded-xl bg-amber/30 px-4 py-3 text-sm font-semibold">
          Only {founders.length} active founder account. Until the second founder is set up, changes that need both founders go through straight away and are logged as made alone.
        </p>
      )}
      {gov.payouts_frozen && <p className="mt-4 rounded-xl bg-danger/10 px-4 py-3 font-bold text-danger">Payouts are frozen. {gov.frozen_note}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-extrabold">Founders</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {founders.map((f) => (
              <li key={f.id} className="rounded-xl bg-mist px-3 py-2">
                <b>{f.full_name}</b> <span className="text-sm text-ink-2">{f.email}</span>
                <span className="mt-1 flex flex-wrap gap-1 text-xs font-bold">
                  <span className="rounded-full bg-navy px-2 py-0.5 text-white">Founder · Owner</span>
                  {isSuperadminEmail(f.email) && <span className="rounded-full bg-green px-2 py-0.5 text-white">Superadmin: can&apos;t be removed</span>}
                  {mfaOn.has(f.id) ? <span className="rounded-full bg-green/15 px-2 py-0.5">Authenticator on</span> : <span className="rounded-full bg-amber/40 px-2 py-0.5">Authenticator not set up</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-2">
            Finance officer: <b>{officer ? officer.full_name : "not appointed"}</b>. The officer can only co-sign with one founder in an emergency, never alone, and never for distributions,
            founders&apos; pay or personal costs.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/admin/approvals" className="font-bold text-sea underline">
              {pendingFounder.length} request(s) waiting for signatures
            </Link>
          </p>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-extrabold">Who approves what</h2>
          <table className="mt-2 w-full text-sm">
            <tbody>
              {RULES.map(([w, who]) => (
                <tr key={w} className="border-t border-line">
                  <td className="py-1.5 pr-2">{w}</td>
                  <td className="py-1.5 font-bold">{who}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-ink-2">
            Limit {ngn(gov.either_limit)} · emergency cap {ngn(gov.emergency_cap)} · reconcile within {gov.emergency_reconcile_hours}h · split payments checked over {gov.split_window_days} days. Nobody
            approves their own request, and money records are never deleted, only voided with a reason.
          </p>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Emergency payments</h2>
        <p className="text-sm text-ink-2">Paid with one founder and the finance officer. A founder must check each against its invoice and bank line within {gov.emergency_reconcile_hours} hours.</p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {emergencies.map((a) => {
            const e = govOf(a)!.emergency!;
            const late = !e.reconciled_at && new Date(e.reconcile_by).getTime() < now;
            return (
              <li key={a.id} className={`rounded-xl px-3 py-2 ${e.reconciled_at ? "bg-mist" : late ? "bg-danger/10" : "bg-amber/20"}`}>
                <b>{a.summary}</b>
                <span className="block text-xs">
                  Signed by {govOf(a)!.signs.map((s) => `${s.name} (${s.as})`).join(" and ")} ·{" "}
                  {e.reconciled_at ? `reconciled by ${e.reconciled_by}, ${dateTime(e.reconciled_at)}` : `${late ? "OVERDUE, " : ""}reconcile by ${dateTime(e.reconcile_by)}`}
                </span>
                {!e.reconciled_at && founder && (
                  <ActionForm action={reconcileEmergencyAction} submit="Confirm reconciled" btn="btn-primary !py-1.5 text-sm" className="mt-1">
                    <input type="hidden" name="id" value={a.id} />
                    <input name="note" className="input" placeholder="What you checked: invoice number, bank line" />
                  </ActionForm>
                )}
              </li>
            );
          })}
          {!emergencies.length && <li className="text-ink-2">No emergency payments.</li>}
        </ul>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-extrabold">Freeze payouts</h2>
          <p className="text-sm text-ink-2">Either founder, or the finance officer, can stop all distributions at once if something looks wrong. Unfreezing needs both founders.</p>
          {gov.payouts_frozen ? (
            <ActionForm action={freezePayoutsAction} submit="Ask to unfreeze (both founders)" btn="btn-ghost !py-2" className="mt-2">
              <input type="hidden" name="unfreeze" value="1" />
              <input name="reason" className="input" placeholder="Why it is safe to unfreeze" />
            </ActionForm>
          ) : (
            <ActionForm action={freezePayoutsAction} submit="Freeze payouts now" btn="btn-ghost !py-2 !text-danger" className="mt-2">
              <input name="reason" className="input" placeholder="Reason" />
            </ActionForm>
          )}
        </section>
        <section id="revenue" className="card p-5">
          <h2 className="text-lg font-extrabold">When our fee counts as revenue</h2>
          <p className="text-sm text-ink-2">To be confirmed by the accountant. Changing it needs both founders.</p>
          <ActionForm action={saveRevenueRuleAction} submit="Propose" btn="btn-navy !py-2" className="mt-2">
            <select name="basis" defaultValue={rule.basis} className="input">
              <option value="delivery">When the file is delivered or released (earned)</option>
              <option value="cash">When the client pays (cash)</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="confirmed" value="1" defaultChecked={rule.confirmed_by_accountant} /> Confirmed by the accountant
            </label>
            <input name="note" className="input" defaultValue={rule.note} placeholder="Accountant's note" />
          </ActionForm>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="text-lg font-extrabold">Change the rules</h2>
        <p className="text-sm text-ink-2">{founder ? "Your proposal goes to the other founder. Nothing changes until they approve." : "Only a founder can propose changes."}</p>
        {founder && (
          <ActionForm action={saveGovernanceAction} submit="Propose changes" btn="btn-navy !py-2" className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm font-bold">
                Either-founder limit ₦
                <input name="either_limit" className="input" defaultValue={gov.either_limit} inputMode="numeric" />
              </label>
              <label className="text-sm font-bold">
                Emergency cap ₦
                <input name="emergency_cap" className="input" defaultValue={gov.emergency_cap} inputMode="numeric" />
              </label>
              <label className="text-sm font-bold">
                Reconcile within (hours)
                <input name="emergency_reconcile_hours" className="input" defaultValue={gov.emergency_reconcile_hours} inputMode="numeric" />
              </label>
              <label className="text-sm font-bold">
                Split-payment window (days)
                <input name="split_window_days" className="input" defaultValue={gov.split_window_days} inputMode="numeric" />
              </label>
            </div>
            <label className="text-sm font-bold">
              Finance officer
              <select name="finance_officer_id" className="input" defaultValue={gov.finance_officer_id ?? ""}>
                <option value="">Not appointed</option>
                {staff
                  .filter((p) => p.active && !isFounder(p))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.role})
                    </option>
                  ))}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-bold">
                Founders&apos; pay categories (one per line)
                <textarea name="founder_pay_categories" rows={5} className="input" defaultValue={gov.founder_pay_categories.join("\n")} />
              </label>
              <label className="text-sm font-bold">
                Never paid under the emergency rule (one per line)
                <textarea name="emergency_excluded" rows={5} className="input" defaultValue={gov.emergency_excluded.join("\n")} />
              </label>
            </div>
            <p className="text-sm font-bold">Company bank accounts</p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-3">
                <input name={`bank_${i}_name`} className="input" defaultValue={gov.bank_accounts[i]?.name ?? ""} placeholder={["Customer funds account", "Operating account", "Reserves account"][i]} />
                <input name={`bank_${i}_bank`} className="input" defaultValue={gov.bank_accounts[i]?.bank ?? ""} placeholder="Bank" />
                <input name={`bank_${i}_last4`} className="input" defaultValue={gov.bank_accounts[i]?.number_last4 ?? ""} placeholder="Last 4 digits" maxLength={4} />
              </div>
            ))}
            <input name="reason" className="input" placeholder="Why (shown to the other founder)" />
          </ActionForm>
        )}
      </section>
    </div>
  );
}
