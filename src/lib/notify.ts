import "server-only";
import { EMAIL_FROM, RESEND_API_KEY, SITE_URL, TERMII_API_KEY, TERMII_SENDER_ID } from "./config";
import { db, nowIso, uid } from "./db";
import type { Notification, Profile } from "./types";

async function log(n: Omit<Notification, "id" | "created_at">) {
  await db.insert("notifications", { ...n, id: uid(), created_at: nowIso() });
}

async function sms(user: Profile, body: string) {
  if (!user.phone) return;
  const to = user.phone.replace(/[^\d]/g, "").replace(/^0/, "234");
  if (!TERMII_API_KEY) {
    console.log(`[demo sms] to ${to}: ${body}`);
    return log({ user_id: user.id, channel: "sms", to, body, status: "simulated" });
  }
  try {
    // Termii: https://developers.termii.com/messaging-api
    const res = await fetch("https://v3.api.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: TERMII_API_KEY, to, from: TERMII_SENDER_ID, sms: body, type: "plain", channel: "generic" }),
    });
    await log({ user_id: user.id, channel: "sms", to, body, status: res.ok ? "sent" : "failed" });
  } catch {
    await log({ user_id: user.id, channel: "sms", to, body, status: "failed" });
  }
}

async function email(user: Profile, subject: string, body: string) {
  if (!user.email) return;
  if (!RESEND_API_KEY) {
    console.log(`[demo email] to ${user.email}: ${subject}`);
    return log({ user_id: user.id, channel: "email", to: user.email, body: `${subject}\n\n${body}`, status: "simulated" });
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({ from: EMAIL_FROM, to: user.email, subject, text: body }),
    });
    await log({ user_id: user.id, channel: "email", to: user.email, body: subject, status: res.ok ? "sent" : "failed" });
  } catch {
    await log({ user_id: user.id, channel: "email", to: user.email, body: subject, status: "failed" });
  }
}

/** Tell the customer about a change on their file, by SMS and email. Never throws. */
export async function notifyCustomer(userId: string, subject: string, text: string, link: string) {
  try {
    const user = await db.get("profiles", { id: userId });
    if (!user) return;
    const url = `${SITE_URL}${link}`;
    await Promise.all([
      sms(user, `Clear Now Now: ${text} ${url}`),
      email(user, `Clear Now Now: ${subject}`, `Hello ${user.full_name},\n\n${text}\n\nSee your file: ${url}\n\nClear Now Now · Ship · Clear · Deliver`),
    ]);
  } catch (e) {
    console.error("notify failed", e);
  }
}
