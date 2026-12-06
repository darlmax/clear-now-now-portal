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

/** Where uploads (and the file-mode data) live. Outside public_html, so only the portal can hand them out. */
export const STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ env("STORAGE_DIR") || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage"));

/* ---------- Sign-in ---------- */
export const ADMIN_EMAIL = env("ADMIN_EMAIL").toLowerCase();
export const ADMIN_PASSWORD = env("ADMIN_PASSWORD");
export const SEED_DEMO_DATA = /^(1|yes|true)$/i.test(env("SEED_DEMO_DATA", DEMO_MODE ? "yes" : "no"));

/* ---------- Payments (Paystack) ---------- */
export const PAYSTACK_SECRET_KEY = env("PAYSTACK_SECRET_KEY");
/** Optional: the newer webhook signing secret (starts with whsec_). */
export const PAYSTACK_WEBHOOK_SECRET = env("PAYSTACK_WEBHOOK_SECRET");
export const PAYSTACK_TEST = PAYSTACK_SECRET_KEY.startsWith("sk_test_");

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

/** Protects the daily job URL (/api/cron?key=...). */
export const CRON_SECRET = env("CRON_SECRET");
