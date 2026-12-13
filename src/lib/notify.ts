import "server-only";
import fs from "node:fs";
import nodemailer, { type Transporter } from "nodemailer";
import {
  ALERT_EMAIL,
  EMAIL_FROM,
  RESEND_API_KEY,
  SENDMAIL_PATH,
  SITE_URL,
  SMTP,
  STAFF_EMAIL,
  TERMII_API_KEY,
  TERMII_BASE_URL,
  TERMII_SENDER_ID,
  TERMII_WHATSAPP_DEVICE_ID,
  TERMII_WHATSAPP_TEMPLATE_ID,
} from "./config";
import { db, nowIso, uid } from "./db";
import { can, isStaff, type Perm } from "./roles";
import { fill, MESSAGES_DEFAULT } from "./content-defaults";
import { getConfig } from "./settings";
import type { Notification, Profile } from "./types";

type Result = { status: Notification["status"]; detail?: string };

export const channels = {
  sms: Boolean(TERMII_API_KEY),
  whatsapp: Boolean(TERMII_API_KEY && TERMII_WHATSAPP_DEVICE_ID && TERMII_WHATSAPP_TEMPLATE_ID),
  email:
    SMTP.host && SMTP.user
      ? ("smtp" as const)
      : RESEND_API_KEY
        ? ("resend" as const)
        : SENDMAIL_PATH && fs.existsSync(SENDMAIL_PATH)
          ? ("sendmail" as const)
          : null,
};

async function log(n: Omit<Notification, "id" | "created_at">, detail?: string) {
  if (detail) console.log(`[notify ${n.channel} ${n.status}] ${n.to}: ${detail}`);
  try {
    await db.insert("notifications", { ...n, body: n.body.slice(0, 4000), id: uid(), created_at: nowIso() });
  } catch (e) {
    console.error("notification log failed", e);
  }
}

/** Nigerian numbers in international form without +, e.g. 2348031234567 */
export const intlPhone = (p: string) => p.replace(/[^\d]/g, "").replace(/^0/, "234");

async function postJson(url: string, body: object): Promise<Result> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const text = await res.text();
    return res.ok ? { status: "sent", detail: text.slice(0, 300) } : { status: "failed", detail: `${res.status} ${text.slice(0, 300)}` };
  } catch (e) {
    return { status: "failed", detail: (e as Error).message };
  }
}

/** SMS through Termii (https://developers.termii.com/messaging-api). */
export async function sendSms(userId: string | null, phone: string, body: string): Promise<Result> {
  const to = intlPhone(phone);
  if (!to) return { status: "failed", detail: "No phone number" };
  const r: Result = TERMII_API_KEY
    ? await postJson(`${TERMII_BASE_URL}/api/sms/send`, { api_key: TERMII_API_KEY, to, from: TERMII_SENDER_ID, sms: body, type: "plain", channel: "generic" })
    : { status: "simulated" };
  await log({ user_id: userId, channel: "sms", to, body, status: r.status }, r.detail);
  return r;
}

/**
 * WhatsApp template message through Termii (https://developer.termii.com/templates).
 * The approved template should have three fields: name, update and link.
 */
export async function sendWhatsApp(userId: string | null, phone: string, data: { name: string; update: string; link: string }): Promise<Result> {
  const to = intlPhone(phone);
  if (!to) return { status: "failed", detail: "No phone number" };
  const r: Result = channels.whatsapp
    ? await postJson(`${TERMII_BASE_URL}/api/send/template`, { api_key: TERMII_API_KEY, phone_number: to, device_id: TERMII_WHATSAPP_DEVICE_ID, template_id: TERMII_WHATSAPP_TEMPLATE_ID, data })
    : { status: "simulated" };
  await log({ user_id: userId, channel: "whatsapp", to, body: `${data.update} ${data.link}`, status: r.status }, r.detail);
  return r;
}

const g = globalThis as unknown as { __cnnMail?: Transporter };
function mailer() {
  g.__cnnMail ??=
    channels.email === "sendmail"
      ? nodemailer.createTransport({ sendmail: true, newline: "unix", path: SENDMAIL_PATH })
      : nodemailer.createTransport({
          host: SMTP.host,
          port: SMTP.port,
          secure: SMTP.port === 465,
          auth: { user: SMTP.user, pass: SMTP.pass },
        });
  return g.__cnnMail;
}

/** Email through your hosting mailbox (SMTP), Resend, or the server's own mail program (sendmail). */
export async function sendEmail(userId: string | null, to: string, subject: string, text: string, opts: { private?: boolean } = {}): Promise<Result> {
  if (!to) return { status: "failed", detail: "No email address" };
  let r: Result = { status: "simulated" };
  if (channels.email === "smtp" || channels.email === "sendmail") {
    try {
      const info = await mailer().sendMail({ from: EMAIL_FROM, to, subject, text });
      r = { status: "sent", detail: info.messageId };
    } catch (e) {
      r = { status: "failed", detail: (e as Error).message };
    }
  } else if (channels.email === "resend") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
        body: JSON.stringify({ from: EMAIL_FROM, to, subject, text }),
      });
      r = res.ok ? { status: "sent" } : { status: "failed", detail: `${res.status} ${(await res.text()).slice(0, 300)}` };
    } catch (e) {
      r = { status: "failed", detail: (e as Error).message };
    }
  }
  // Private emails (password links) are only kept in the log while email is simulated, so you can test without a mailbox.
  const body = opts.private && r.status !== "simulated" ? `${subject}\n\n(contents hidden: contains a private link)` : `${subject}\n\n${text}`;
  await log({ user_id: userId, channel: "email", to, body, status: r.status }, r.detail);
  return r;
}

/** Tell the customer about a change on their file, by SMS, WhatsApp and email. Never throws. */
export async function notifyCustomer(userId: string, subject: string, text: string, link: string) {
  try {
    const user = await db.get("profiles", { id: userId });
    if (!user) return;
    const url = `${SITE_URL}${link}`;
    const m = await getConfig("messages");
    const vars = { name: user.full_name, first_name: firstName(user), link: url };
    await Promise.all([
      user.phone ? sendSms(user.id, user.phone, `${m.sms_prefix || MESSAGES_DEFAULT.sms_prefix} ${text} ${url}`.slice(0, 600)) : null,
      // WhatsApp only for clients who opted in at sign-up or in their account.
      user.phone && user.whatsapp_opt_in ? sendWhatsApp(user.id, user.phone, { name: firstName(user), update: text, link: url }) : null,
      sendEmail(user.id, user.email, `${m.sms_prefix || MESSAGES_DEFAULT.sms_prefix} ${subject}`, `${fill(m.email_greeting || MESSAGES_DEFAULT.email_greeting, vars)}\n\n${text}\n\n${fill(m.email_footer || MESSAGES_DEFAULT.email_footer, vars)}`),
    ]);
  } catch (e) {
    console.error("notify failed", e);
  }
}

/**
 * Sends one of the client message templates (Staff > Wording > Messages). `extra` is appended
 * to the text (e.g. the "payment now due" line after a stage message).
 */
/** Saved template over the default; a blank subject or message falls back to the original. */
function pickTemplate(key: string, saved?: { subject?: string; text?: string }) {
  const d = MESSAGES_DEFAULT.templates[key] ?? { subject: key, text: "" };
  return { subject: saved?.subject?.trim() || d.subject, text: saved?.text?.trim() || d.text };
}

export async function notifyClient(userId: string, key: string, vars: Record<string, string | number | null | undefined>, link: string, extra = "") {
  const m = await getConfig("messages");
  const t = pickTemplate(key, m.templates?.[key]);
  const text = [fill(t.text, vars).trim(), extra.trim()].filter(Boolean).join(" ");
  await notifyCustomer(userId, fill(t.subject, vars), text, link);
}

/** A template's text on its own, e.g. the bill line added to a stage message. */
export async function templateText(key: string, vars: Record<string, string | number | null | undefined>) {
  const m = await getConfig("messages");
  const t = pickTemplate(key, m.templates?.[key]);
  return fill(t.text, vars);
}

const firstName = (u: Profile) => u.full_name.split(/\s+/)[0] || "there";

/**
 * Email the team about client activity. With `perm` (one or a list), only staff who hold one of
 * those permissions (e.g. finance for payments), so each role gets the emails it acts on.
 * `alsoIds` adds named staff (a file's owner). STAFF_EMAIL, if set, always gets a copy. Never throws.
 */
export async function notifyStaff(subject: string, text: string, link: string, perm?: Perm | Perm[], alsoIds: string[] = []) {
  try {
    const perms = perm ? (Array.isArray(perm) ? perm : [perm]) : null;
    const staff = (await db.list("profiles")).filter(
      (p) => isStaff(p.role) && p.active && (alsoIds.includes(p.id) || !perms || perms.some((x) => can(p.role, x))),
    );
    const to = Array.from(new Set([...(STAFF_EMAIL ? [STAFF_EMAIL] : []), ...staff.map((p) => p.email)]));
    const url = `${SITE_URL}${link}`;
    await Promise.all(to.map((addr) => sendEmail(null, addr, `[Clear Now Now staff] ${subject}`, `${text}\n\nOpen the file: ${url}`)));
  } catch (e) {
    console.error("staff notify failed", e);
  }
}

/**
 * Email about one client file. Once the file has an owner (or escalation contact), only they
 * hear about it; until then, staff holding `perm` do. Staff holding an `always` permission are
 * told either way (e.g. finance about money). Never throws.
 */
export async function notifyFileStaff(
  s: { assigned_to: string | null; escalation_owner: string | null },
  subject: string,
  text: string,
  link: string,
  perm: Perm | Perm[],
  always: Perm[] = [],
) {
  try {
    const team = [s.assigned_to, s.escalation_owner].filter((x): x is string => !!x);
    if (team.length) {
      const active = (await db.list("profiles")).filter((p) => team.includes(p.id) && p.active && isStaff(p.role));
      // An empty perm list means "nobody by role": only the named file team (plus any `always` roles).
      if (active.length) return await notifyStaff(subject, text, link, always, active.map((p) => p.id));
    }
    return await notifyStaff(subject, text, link, [...(Array.isArray(perm) ? perm : [perm]), ...always]);
  } catch (e) {
    console.error("file staff notify failed", e);
  }
}

/** Server errors and failed jobs: one email per distinct problem per hour. Never throws. */
const g2 = globalThis as unknown as { __cnnAlerts?: Map<string, number> };
export async function alertOps(subject: string, detail: string) {
  try {
    const seen = (g2.__cnnAlerts ??= new Map());
    const key = subject.slice(0, 120);
    if (Date.now() - (seen.get(key) ?? 0) < 3_600_000) return;
    seen.set(key, Date.now());
    console.error(`[ALERT] ${subject}\n${detail}`);
    const to = ALERT_EMAIL || STAFF_EMAIL;
    if (to) await sendEmail(null, to, `[Clear Now Now ALERT] ${subject}`, `${detail}\n\nTime: ${new Date().toISOString()}\nSite: ${SITE_URL}`);
  } catch (e) {
    console.error("alert failed", e);
  }
}
