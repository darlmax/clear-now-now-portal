import { loadDemoAction, removeDemoAction } from "@/app/actions/admin-system";
import { ActionForm, TestMessageForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { keyStatus } from "@/lib/crypto";
import {
  ALERT_EMAIL,
  APP_ENV,
  IS_PRODUCTION,
  REQUIRE_STAFF_MFA,
  SIMULATE_PAYMENTS,
  ADMIN_EMAIL,
  CRON_SECRET,
  DB_MODE,
  EMAIL_FROM,
  PAYSTACK_SECRET_KEY,
  PAYSTACK_TEST,
  SITE_URL,
  STAFF_EMAIL,
  SUPPORT_WHATSAPP,
  TERMII_SENDER_ID,
} from "@/lib/config";
import { db, dbHealth } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { channels } from "@/lib/notify";
import { scannerStatus, uploadsWritable } from "@/lib/storage";

export const metadata = { title: "Admin · System" };

type Check = { name: string; state: "ok" | "fallback" | "error"; detail: string; fix?: string };

const BADGE = {
  ok: "bg-green/10 text-green",
  fallback: "bg-amber/20 text-navy",
  error: "bg-danger/10 text-danger",
};
const WORD = { ok: "Working", fallback: "Fallback", error: "Problem" };

export default async function SystemPage() {
  const admin = await requirePerm("system.view", "/admin/system");
  const key = keyStatus();
  const scan = scannerStatus();
  const [health, log] = await Promise.all([dbHealth(), db.list("notifications", { order: ["created_at", "desc"], limit: 60 })]);
  const up = uploadsWritable();
  const checks: Check[] = [
    {
      name: "Environment",
      state: IS_PRODUCTION ? "ok" : "fallback",
      detail: IS_PRODUCTION
        ? "Production: no sample data, no simulated payments, MFA required for staff."
        : `${APP_ENV}: a test site.${SIMULATE_PAYMENTS ? " Payments are simulated." : ""}`,
      fix: IS_PRODUCTION ? undefined : "On the live site set APP_ENV=production.",
    },
    {
      name: "File encryption",
      state: key.ok ? "ok" : IS_PRODUCTION ? "error" : "fallback",
      detail: key.detail,
      fix: key.ok
        ? "Keep a copy of FILE_ENCRYPTION_KEY in the password manager: without it, uploaded files can't be read."
        : "Set FILE_ENCRYPTION_KEY (64 hex characters) and keep a copy offline.",
    },
    {
      name: "Virus scanning",
      state: scan.ok ? "ok" : "fallback",
      detail: scan.detail,
      fix: scan.ok ? undefined : "Ask the host whether ClamAV is installed and set CLAMSCAN_PATH.",
    },
    {
      name: "Staff MFA",
      state: REQUIRE_STAFF_MFA ? "ok" : IS_PRODUCTION ? "error" : "fallback",
      detail: REQUIRE_STAFF_MFA ? "Every staff sign-in needs an authenticator code." : "Off on this test site (REQUIRE_STAFF_MFA=no).",
    },
    {
      name: "Error alerts",
      state: ALERT_EMAIL || STAFF_EMAIL ? "ok" : "fallback",
      detail: ALERT_EMAIL || STAFF_EMAIL ? `Errors and failed jobs email ${ALERT_EMAIL || STAFF_EMAIL}` : "No ALERT_EMAIL: errors are only in the server log.",
    },
    {
      name: "Database",
      state: !health.ok ? "error" : DB_MODE === "mysql" ? "ok" : "fallback",
      detail: health.detail,
      fix: DB_MODE === "file" ? "Add DB_HOST, DB_NAME, DB_USER and DB_PASSWORD to keep data in MySQL." : undefined,
    },
    { name: "File uploads", state: up.ok ? "ok" : "error", detail: up.detail },
    {
      name: "Sign-in security",
      state: SITE_URL.startsWith("https://") ? "ok" : "fallback",
      detail: SITE_URL.startsWith("https://") ? "Secure sign-in cookies on" : "SITE_URL is not https, so sign-in cookies are not marked secure.",
    },
    {
      name: "Payments (Paystack)",
      state: PAYSTACK_SECRET_KEY ? "ok" : "fallback",
      detail: PAYSTACK_SECRET_KEY
        ? PAYSTACK_TEST
          ? "Test mode: no real money moves. Use Paystack's test cards."
          : "LIVE mode: real money"
        : "No key: Pay now marks bills paid at once (simulated).",
      fix: PAYSTACK_SECRET_KEY ? `Webhook URL to set in Paystack: ${SITE_URL}/api/paystack/webhook` : "Add PAYSTACK_SECRET_KEY (sk_test_...).",
    },
    {
      name: "SMS (Termii)",
      state: channels.sms ? "ok" : "fallback",
      detail: channels.sms ? `Sender ID ${TERMII_SENDER_ID}` : "No key: SMS are only written to the log below.",
      fix: channels.sms ? undefined : "Add TERMII_API_KEY and TERMII_SENDER_ID.",
    },
    {
      name: "WhatsApp (Termii)",
      state: channels.whatsapp ? "ok" : "fallback",
      detail: channels.whatsapp ? "Template messages on" : "Not set up: WhatsApp updates are only written to the log.",
      fix: channels.whatsapp ? undefined : "Add TERMII_WHATSAPP_DEVICE_ID and TERMII_WHATSAPP_TEMPLATE_ID once Termii approves your template.",
    },
    {
      name: "Email",
      state: channels.email ? "ok" : "fallback",
      detail:
        channels.email === "smtp"
          ? `Your hosting mailbox (SMTP), from ${EMAIL_FROM}`
          : channels.email === "resend"
            ? `Resend, from ${EMAIL_FROM}`
            : channels.email === "sendmail"
              ? `The server's own mail program (like PHP mail), from ${EMAIL_FROM}. Fine for testing; some inboxes may put these in spam.`
              : "Not set up: emails (including password resets) are only written to the log.",
      fix: channels.email
        ? `Staff alerts go to ${STAFF_EMAIL || "every staff account's email"}.${channels.email === "sendmail" ? " For better delivery later, add SMTP_HOST, SMTP_USER and SMTP_PASSWORD from a hosting mailbox." : ""}`
        : "Add SMTP_HOST, SMTP_USER and SMTP_PASSWORD from a mailbox you create in the hosting panel.",
    },
    {
      name: "Daily jobs",
      state: CRON_SECRET ? "ok" : "fallback",
      detail: CRON_SECRET ? "Reminders, port clock and exchange rate run when the cron job calls the portal." : "Not set up: no payment reminders or port-clock warnings.",
      fix: CRON_SECRET ? `Cron job command: curl -s "${SITE_URL}/api/cron?key=YOUR_CRON_SECRET"` : "Add CRON_SECRET, then a daily cron job in the hosting panel.",
    },
    {
      name: "WhatsApp chat button",
      state: SUPPORT_WHATSAPP ? "ok" : "fallback",
      detail: SUPPORT_WHATSAPP ? `Clients can chat with +${SUPPORT_WHATSAPP}` : "Hidden until SUPPORT_WHATSAPP is set.",
    },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">System check</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          What is connected. &quot;Fallback&quot; means the portal still works, but that part is simulated until you add its key in Setup Node.js App and restart. Address:{" "}
          {SITE_URL}
          {ADMIN_EMAIL ? ` · First staff login: ${ADMIN_EMAIL}` : ""}
        </p>
      </div>
      <section className="card divide-y divide-line">
        {checks.map((c) => (
          <div key={c.name} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
            <span className={`w-24 shrink-0 rounded-full px-2.5 py-1 text-center text-xs font-extrabold ${BADGE[c.state]}`}>{WORD[c.state]}</span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-bold">{c.name}</p>
              <p className="break-words text-ink-2">{c.detail}</p>
              {c.fix && <p className="mt-0.5 break-words text-xs text-ink-2">{c.fix}</p>}
            </div>
          </div>
        ))}
      </section>
      <section className="card p-5">
        <h2 className="mb-1 text-lg font-extrabold">Send a test message</h2>
        <p className="mb-3 text-sm text-ink-2">Checks that SMS, WhatsApp or email really arrive.</p>
        <TestMessageForm defaultEmail={admin.email} defaultPhone={admin.phone} />
      </section>
      {admin.role === "owner" && !IS_PRODUCTION && (
        <section className="card p-5">
          <h2 className="mb-1 text-lg font-extrabold">Demo data (test site only)</h2>
          <p className="mb-3 text-sm text-ink-2">
            Adds about a year of sample clients, files, payments and expenses, plus the demo staff logins, so the dashboard, finance pages and reports have something to show. Real
            data is not touched. Remove it before real clients use this site. Not available on the live site.
          </p>
          <div className="flex flex-wrap gap-3">
            <ActionForm action={loadDemoAction} submit="Load demo data" btn="btn-primary !py-2.5">
              <span />
            </ActionForm>
            <ActionForm action={removeDemoAction} submit="Remove demo data" btn="btn-ghost !py-2.5" confirm="Remove all the sample records, including the demo staff logins?">
              <span />
            </ActionForm>
          </div>
        </section>
      )}
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-extrabold">Message log (latest 60)</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-ink-2">
              <tr>
                <th className="py-1.5">When</th>
                <th className="py-1.5">Channel</th>
                <th className="py-1.5">To</th>
                <th className="py-1.5">Status</th>
                <th className="py-1.5">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line align-top">
              {log.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-3 text-ink-2">
                    Nothing yet.
                  </td>
                </tr>
              )}
              {log.map((n) => (
                <tr key={n.id}>
                  <td className="py-2 pr-3 whitespace-nowrap">{dateTime(n.created_at)}</td>
                  <td className="py-2 pr-3 uppercase">{n.channel}</td>
                  <td className="py-2 pr-3">{n.to}</td>
                  <td className={`py-2 pr-3 font-bold ${n.status === "sent" ? "text-green" : n.status === "failed" ? "text-danger" : "text-ink-2"}`}>{n.status}</td>
                  <td className="max-w-md py-2 whitespace-pre-wrap">{n.body.length > 400 ? n.body.slice(0, 400) + "…" : n.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
