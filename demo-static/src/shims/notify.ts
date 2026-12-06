import { db, nowIso, uid } from "./db";

/** Demo: SMS and email are not sent. They are logged and shown as a pop-up note instead. */
export async function notifyCustomer(userId: string, subject: string, text: string, link: string) {
  try {
    const user = await db.get("profiles", { id: userId });
    if (!user) return;
    const base = `${location.origin}${location.pathname}#`;
    const to = user.phone.replace(/[^\d]/g, "").replace(/^0/, "234");
    await db.insert("notifications", { id: uid(), user_id: user.id, channel: "sms", to, body: `Clear Now Now: ${text} ${base}${link}`, status: "simulated", created_at: nowIso() });
    await db.insert("notifications", { id: uid(), user_id: user.id, channel: "email", to: user.email, body: `Clear Now Now: ${subject}\n\n${text}`, status: "simulated", created_at: nowIso() });
    window.dispatchEvent(new CustomEvent("cnn-notify", { detail: { to: user.full_name, phone: user.phone, email: user.email, subject, text } }));
  } catch (e) {
    console.error("notify failed", e);
  }
}
