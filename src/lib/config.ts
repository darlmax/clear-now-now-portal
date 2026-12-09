import path from "node:path";

const env = (k: string, d = "") => (process.env[k] ?? "").trim() || d;

/** Sub-folder the portal is served from, e.g. "/staging". Set at build time. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
/** Full public address of the portal, including the sub-folder, e.g. https://dataplex.com.ng/staging */
export const SITE_URL = env("SITE_URL", env("NEXT_PUBLIC_SITE_URL", "http://localhost:3000")).replace(/\/$/, "");

/* ---------- Database ---------- */
export const MYSQL = {
  host: env("DB_HOST", "localhost"),
  port: Number(env("DB_PORT", "3306")),
  database: env("DB_NAME"),
  user: env("DB_USER"),
  password: env("DB_PASSWORD"),
};
/** With no database details the portal keeps its data in a local file (handy for a quick demo). */
export const DB_MODE: "mysql" | "file" = MYSQL.database && MYSQL.user ? "mysql" : "file";
export const DEMO_MODE = DB_MODE === "file";

/**
 * staging (default) or production. Production refuses demo behaviour: no sample data,
 * no simulated payments, staff must use MFA, and uploads must be encrypted with your own key.
 */
export const APP_ENV: "production" | "staging" = /^prod/i.test(env("APP_ENV")) ? "production" : "staging";
export const IS_PRODUCTION = APP_ENV === "production";

/** Where uploads (and the file-mode data) live. Outside public_html, so only the portal can hand them out. */
export const STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ env("STORAGE_DIR") || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage"));

/* ---------- Sign-in ---------- */
export const ADMIN_EMAIL = env("ADMIN_EMAIL").toLowerCase();
export const ADMIN_PASSWORD = env("ADMIN_PASSWORD");
/** Name shown for the superadmin (the portal greets them by it). */
export const ADMIN_NAME = env("ADMIN_NAME") || "Darlington";
export const SEED_DEMO_DATA = !IS_PRODUCTION && /^(1|yes|true)$/i.test(env("SEED_DEMO_DATA", DEMO_MODE ? "yes" : "no"));
/**
 * Staff authenticator-app step (the QR code / 6-digit code), set by REQUIRE_STAFF_MFA:
 *  - "owners" (default): only Owner accounts (the founders and the superadmin) need a code; other staff
 *    and clients sign in with email and password.
 *  - "yes": every staff sign-in needs a code; staff without an app are sent to set one up.
 *  - "optional": only staff who already set up an app are asked; nobody is made to set one up.
 *  - "no": never asked, not even staff who set one up. Sign-in is email and password only.
 * Turned off, it shows as a red item in Staff > System check and Launch readiness, because the
 * owner's review asks for staff MFA before launch. Switch it back on by setting "yes".
 */
export const STAFF_MFA_MODE: "required" | "owners" | "optional" | "off" = (() => {
  const v = env("REQUIRE_STAFF_MFA", DEMO_MODE ? "no" : "owners").toLowerCase();
  if (/^(0|no|false|off)$/.test(v)) return "off";
  if (/^optional$/.test(v)) return "optional";
  if (/^(owners?|admins?|founders?)$/.test(v)) return "owners";
  return "required";
})();
/** True when every staff sign-in must pass an authenticator code. */
export const REQUIRE_STAFF_MFA = STAFF_MFA_MODE === "required";
/** Whether this staff member must enter an authenticator code, given whether they have set one up. */
export const staffMfaNeeded = (mfaEnabled: boolean | null | undefined, role?: string | null) =>
  STAFF_MFA_MODE === "required" ||
  (STAFF_MFA_MODE === "owners" && (role === "owner" || role === "admin" || !!mfaEnabled)) ||
  (STAFF_MFA_MODE === "optional" && !!mfaEnabled);

/** The superadmin: the founder account from ADMIN_EMAIL. It can't be switched off, demoted or deleted. */
export const isSuperadminEmail = (email: string | null | undefined) => !!ADMIN_EMAIL && (email ?? "").toLowerCase() === ADMIN_EMAIL;
/** A second founder account created on first start (the owner's own login), from FOUNDER2_* settings. */
export const FOUNDER2 = { email: env("FOUNDER2_EMAIL").toLowerCase(), name: env("FOUNDER2_NAME"), password: env("FOUNDER2_PASSWORD") };

/* ---------- Documents ---------- */
/** 64 hex characters (32 bytes). Encrypts uploaded files at rest. Required in production. */
export const FILE_ENCRYPTION_KEY = env("FILE_ENCRYPTION_KEY");
/** Optional virus scanner, e.g. /usr/bin/clamscan or /usr/bin/clamdscan. */
export const CLAMSCAN_PATH = env("CLAMSCAN_PATH");

/* ---------- Agreement shown at booking ---------- */
export const AGREEMENT_VERSION = env("AGREEMENT_VERSION", "2026-12-draft-1");

/* ---------- Alerts ---------- */
/** Server errors and failed jobs are emailed here (default: STAFF_EMAIL). */
export const ALERT_EMAIL = env("ALERT_EMAIL");

/* ---------- Payments (Paystack) ---------- */
export const PAYSTACK_SECRET_KEY = env("PAYSTACK_SECRET_KEY");
/** Optional: the newer webhook signing secret (starts with whsec_). */
export const PAYSTACK_WEBHOOK_SECRET = env("PAYSTACK_WEBHOOK_SECRET");
export const PAYSTACK_TEST = PAYSTACK_SECRET_KEY.startsWith("sk_test_");
/** Payments are simulated only on a test site with no Paystack key. Production never simulates. */
export const SIMULATE_PAYMENTS = !PAYSTACK_SECRET_KEY && !IS_PRODUCTION;

/* ---------- SMS and WhatsApp (Termii) ---------- */
export const TERMII_API_KEY = env("TERMII_API_KEY");
export const TERMII_BASE_URL = env("TERMII_BASE_URL", "https://v3.api.termii.com").replace(/\/$/, "");
export const TERMII_SENDER_ID = env("TERMII_SENDER_ID", "ClearNowNow");
export const TERMII_WHATSAPP_DEVICE_ID = env("TERMII_WHATSAPP_DEVICE_ID");
export const TERMII_WHATSAPP_TEMPLATE_ID = env("TERMII_WHATSAPP_TEMPLATE_ID");

/* ---------- Email: your hosting mailbox (SMTP), or Resend ---------- */
export const SMTP = {
  host: env("SMTP_HOST"),
  port: Number(env("SMTP_PORT", "465")),
  user: env("SMTP_USER"),
  pass: env("SMTP_PASSWORD"),
};
export const RESEND_API_KEY = env("RESEND_API_KEY");
/** With no mailbox, the server's own mail program (like PHP mail()) sends instead. */
export const SENDMAIL_PATH = env("SENDMAIL_PATH", "/usr/sbin/sendmail");
const siteDomain = (() => {
  try {
    return new URL(SITE_URL).hostname.replace(/^www\./, "");
  } catch {
    return "example.com";
  }
})();
const fromAddress = env("MAIL_FROM", SMTP.user || `portal@${siteDomain}`);
export const EMAIL_FROM = env("EMAIL_FROM", `Clear Now Now <${fromAddress}>`);
/** Staff inbox for new bookings, uploads, messages and payments. Defaults to every admin's email. */
export const STAFF_EMAIL = env("STAFF_EMAIL");

/* ---------- Contact shown to clients ---------- */
export const SUPPORT_WHATSAPP = env("SUPPORT_WHATSAPP").replace(/[^\d]/g, "");
export const SUPPORT_PHONE = env("SUPPORT_PHONE");
export const SUPPORT_EMAIL = env("SUPPORT_EMAIL");

/** Protects the daily job URL (/api/cron?key=...). */
export const CRON_SECRET = env("CRON_SECRET");
