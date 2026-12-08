import { signOffAction } from "@/app/actions/settings";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { CRON_SECRET, DB_MODE, IS_PRODUCTION, PAYSTACK_SECRET_KEY, PAYSTACK_TEST, PAYSTACK_WEBHOOK_SECRET, SITE_URL, STAFF_MFA_MODE } from "@/lib/config";
import { keyStatus } from "@/lib/crypto";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { fxBook } from "@/lib/fx";
import { can, isStaff } from "@/lib/roles";
import { getConfig, TBC } from "@/lib/settings";
import { getGovernance, isFounder } from "@/lib/governance";

export const metadata = { title: "Staff · Launch gate" };

type Item = { area: string; name: string; ok: boolean; detail: string };

const SIGNERS: [string, string][] = [
  ["founder", "Founder: business rules, prices, policies"],
  ["agent", "Licensed agent: stages, duty rates, Customs wording"],
  ["finance", "Finance: payments, reconciliation, refunds"],
  ["developer", "Developer: security, backups, monitoring"],
];

export default async function LaunchPage() {
  const me = await requirePerm("system.view", "/admin/launch");
  const [settings, freight, towing, delivery, fx, company, policies, pt, insurance, profiles, creds, signoff, events] = await Promise.all([
    db.list("rate_settings"),
    db.list("freight_lanes"),
    db.list("towing_zones"),
    db.list("delivery_zones"),
    fxBook(),
    getConfig("company"),
    getConfig("policies"),
    getConfig("port_times"),
    getConfig("insurance"),
    db.list("profiles"),
    db.list("credentials"),
    getConfig("launch_signoff"),
    db.list("payment_events", { limit: 1 }),
  ]);
  const [gov, rule, periods] = await Promise.all([getGovernance(), getConfig("revenue_rule"), db.list("periods")]);
  const founderList = profiles.filter((p) => isFounder(p) && p.active !== false);
  const today = new Date().toISOString().slice(0, 10);
  const staff = profiles.filter((p) => isStaff(p.role) && p.active !== false);
  const noMfa = staff.filter((p) => !creds.find((c) => c.id === p.id)?.mfa_enabled);
  const approvers = staff.filter((p) => can(p.role, "approvals.finance"));
  const rateApprovers = staff.filter((p) => can(p.role, "rates.approve"));
  const suppliers = [...freight, ...towing, ...delivery];
  const placeholders = (o: object) => Object.entries(o).filter(([, v]) => typeof v === "string" && v.includes(TBC)).map(([k]) => k.replace(/_/g, " "));
  const companyTbc = placeholders(company);
  const policyTbc = placeholders(policies);
  const insuranceTbc = placeholders(insurance);
  const items: Item[] = [
    { area: "Rates", name: "Three exchange rates approved and current", ok: Object.values(fx).every((f) => f.verified && !f.expired), detail: Object.entries(fx).filter(([, f]) => !f.verified || f.expired).map(([k]) => k).join(", ") || "All approved" },
    { area: "Rates", name: "Customs duty and levy figures verified by the agent", ok: settings.every((s) => !s.verify || s.verified_at), detail: `${settings.filter((s) => s.verify && !s.verified_at).length} not verified` },
    { area: "Rates", name: "Supplier rates verified and in date", ok: suppliers.every((r) => r.verified_at && (!r.valid_until || r.valid_until >= today)), detail: `${suppliers.filter((r) => !r.verified_at).length} unverified, ${suppliers.filter((r) => r.valid_until && r.valid_until < today).length} expired` },
    { area: "Operations", name: "Port free days confirmed by the agent", ok: pt.confirmed, detail: pt.confirmed ? "Confirmed" : "Still estimates" },
    { area: "Trust", name: "Company, CAC and licensed agent details filled in", ok: companyTbc.length === 0, detail: companyTbc.join(", ") || "Complete" },
    { area: "Trust", name: "Insurance details from the insurer", ok: insuranceTbc.length === 0, detail: insuranceTbc.join(", ") || "Complete" },
    { area: "Legal", name: "Refund, cancellation, savings, extra-charge, FX and complaints policies final", ok: policyTbc.length === 0, detail: policyTbc.join(", ") || "Complete" },
    { area: "People", name: "Every staff member has their own login with MFA", ok: noMfa.length === 0, detail: noMfa.length ? `Not set up: ${noMfa.map((p) => p.full_name).join(", ")}` : `${staff.length} staff` },
    { area: "Security", name: "Staff authenticator step switched on (REQUIRE_STAFF_MFA=yes)", ok: STAFF_MFA_MODE === "required", detail: STAFF_MFA_MODE === "required" ? "Required for every staff sign-in" : STAFF_MFA_MODE === "owners" ? "Owners only at the moment (REQUIRE_STAFF_MFA=owners)" : STAFF_MFA_MODE === "optional" ? "Optional at the moment" : "Off at the moment: email and password only" },
    { area: "People", name: "At least two people can approve payments (maker-checker)", ok: approvers.length >= 2, detail: `${approvers.length} can approve payments, ${rateApprovers.length} can approve rates` },
    { area: "Founders", name: "Two founder accounts with equal rights", ok: founderList.length >= 2, detail: founderList.map((p) => p.full_name).join(", ") || "None" },
    { area: "Founders", name: "Finance officer appointed (emergency co-approval only)", ok: !!gov.finance_officer_id, detail: profiles.find((p) => p.id === gov.finance_officer_id)?.full_name ?? "Not appointed" },
    { area: "Founders", name: "Company bank accounts recorded (customer funds kept separate)", ok: gov.bank_accounts.length >= 2 && gov.bank_accounts.every((b) => !b.bank.includes("[to confirm]") && b.number_last4), detail: gov.bank_accounts.map((b) => `${b.name}: ${b.bank}`).join("; ") },
    { area: "Finance", name: "Revenue rule confirmed by the accountant", ok: rule.confirmed_by_accountant, detail: rule.basis === "cash" ? "Fee counted when paid" : "Fee counted on delivery" },
    { area: "Finance", name: "A month reconciled against the bank and closed", ok: periods.some((p) => p.status === "closed"), detail: `${periods.filter((p) => p.status === "closed").length} closed` },
    { area: "Security", name: "Production mode on", ok: IS_PRODUCTION, detail: IS_PRODUCTION ? "APP_ENV=production" : "Test site" },
    { area: "Security", name: "File encryption key set", ok: keyStatus().ok, detail: keyStatus().detail },
    { area: "Security", name: "HTTPS address", ok: SITE_URL.startsWith("https://"), detail: SITE_URL },
    { area: "Payments", name: "Paystack live key and webhook secret", ok: Boolean(PAYSTACK_SECRET_KEY && !PAYSTACK_TEST && PAYSTACK_WEBHOOK_SECRET), detail: !PAYSTACK_SECRET_KEY ? "No key" : PAYSTACK_TEST ? "Test key" : "Live key" },
    { area: "Payments", name: "Webhook received at least once", ok: events.length > 0, detail: events.length ? "Yes" : "No payment events logged yet" },
    { area: "Operations", name: "Daily job (reminders, port warnings, retention) scheduled", ok: Boolean(CRON_SECRET), detail: CRON_SECRET ? "CRON_SECRET set; check the hosting cron runs daily" : "Not set" },
    { area: "Operations", name: "Database", ok: DB_MODE === "mysql", detail: DB_MODE === "mysql" ? "MySQL" : "File storage (test only)" },
  ];
  const done = items.filter((i) => i.ok).length;
  const signed = SIGNERS.filter(([k]) => signoff[k]).length;
  const canSign = can(me.role, "settings.edit");
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Launch gate</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          From the pre-launch report: go live with real client money only when every line below is green and all four people have signed off. Manual items (backup restore test, pilot files, lawyer review, security review) are in the handover checklist in the deploy guide.
        </p>
      </div>
      <div className={`rounded-2xl p-5 ${done === items.length && signed === SIGNERS.length ? "bg-green/10" : "bg-amber/15"}`}>
        <p className="text-2xl font-extrabold">
          {done} of {items.length} checks passed · {signed} of {SIGNERS.length} sign-offs
        </p>
        <p className="text-sm">{done === items.length && signed === SIGNERS.length ? "Ready for a controlled pilot." : "Not ready for real client money yet."}</p>
      </div>
      <ul className="card divide-y divide-line">
        {items.map((i) => (
          <li key={i.name} className="flex items-start gap-3 px-5 py-3 text-sm">
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${i.ok ? "bg-green text-white" : "bg-amber"}`}>{i.ok ? "✓" : "!"}</span>
            <div className="min-w-0">
              <p className="font-bold">
                <span className="mr-1.5 text-xs font-semibold text-ink-2 uppercase">{i.area}</span>
                {i.name}
              </p>
              <p className="break-words text-ink-2">{i.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-extrabold">Sign-offs</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {SIGNERS.map(([k, label]) => (
            <li key={k} className="rounded-xl border border-line p-4">
              <p className="font-bold">{label}</p>
              {signoff[k] ? (
                <p className="mt-1 text-sm text-green">
                  Signed by {signoff[k]!.name}, {dateTime(signoff[k]!.at)}
                </p>
              ) : (
                <p className="mt-1 text-sm text-ink-2">Not signed</p>
              )}
              {canSign && (
                <ActionForm action={signOffAction} submit={signoff[k] ? "Update" : "Sign off"} className="mt-2" btn="btn-ghost !py-2 text-sm">
                  <input type="hidden" name="who" value={k} />
                  <input name="name" className="input !py-2" placeholder="Full name (leave empty to remove)" defaultValue={signoff[k]?.name ?? ""} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
