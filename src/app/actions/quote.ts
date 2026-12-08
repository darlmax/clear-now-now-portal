"use server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getRateBook, saveQuote } from "@/lib/portal";
import { computeQuote } from "@/lib/quote";
import type { QuoteInput, QuoteResult, Service } from "@/lib/types";
import { cleanSource } from "@/lib/sources";

const SERVICES: Service[] = ["full", "ship_only", "ship_support", "clear_only", "clear_deliver"];
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const n = (v: unknown) => Math.max(0, Number(v) || 0);

function clean(i: QuoteInput): QuoteInput {
  const condition = pick(i.condition, ["runs", "non_running", "accident", "unknown"] as const, "runs");
  const title_status = pick(i.title_status, ["clean", "salvage", "rebuilt", "pending"] as const, "clean");
  return {
    vin: String(i.vin ?? "").trim().toUpperCase().slice(0, 17),
    make: String(i.make ?? "").trim().slice(0, 40),
    model: String(i.model ?? "").trim().slice(0, 60),
    year: Number(i.year) || 0,
    manufacture_year: Number(i.manufacture_year) || 0,
    manufacture_month: Math.min(12, Number(i.manufacture_month) || 0),
    engine_cc: n(i.engine_cc),
    fuel: pick(i.fuel, ["petrol", "diesel", "hybrid", "electric"] as const, "petrol"),
    size_class: pick(i.size_class, ["sedan", "suv", "pickup"] as const, "sedan"),
    left_hand_drive: Boolean(i.left_hand_drive),
    condition,
    title_status,
    clean_title: title_status === "clean",
    runs: condition === "runs",
    price_paid_usd: n(i.price_paid_usd),
    pickup_zip: String(i.pickup_zip ?? "").trim().slice(0, 5),
    service: pick(i.service, SERVICES, "full"),
    method: i.method === "roro" ? "roro" : "container",
    delivery_zone_id: String(i.delivery_zone_id ?? ""),
    delivery_address: String(i.delivery_address ?? "").trim().slice(0, 200),
    arrival_status: pick(i.arrival_status, ["at_sea", "arrived", ""] as const, ""),
    arrival_date: /^\d{4}-\d{2}-\d{2}$/.test(String(i.arrival_date ?? "")) ? String(i.arrival_date) : "",
    bl_number: String(i.bl_number ?? "").trim().toUpperCase().slice(0, 40),
    shipping_line: String(i.shipping_line ?? "").trim().slice(0, 60),
    terminal: String(i.terminal ?? "").trim().slice(0, 60),
    freight_paid_usd: n(i.freight_paid_usd),
    insurance_paid_usd: n(i.insurance_paid_usd),
  };
}

export async function quoteAction(raw: QuoteInput): Promise<QuoteResult> {
  const input = clean(raw);
  if (!input.make || !input.model) return { ok: false, reasons: ["Enter the make and model, or look up the VIN."] };
  return computeQuote(input, await getRateBook());
}

export async function saveQuoteAction(raw: QuoteInput): Promise<{ ref?: string; error?: string }> {
  const input = clean(raw);
  const result = computeQuote(input, await getRateBook());
  if (!result.ok) return { error: result.reasons.join(" ") };
  const user = await getUser();
  const q = await saveQuote(input, result, user?.id ?? null);
  return { ref: q.ref };
}

/** "Find my quote": the reference, plus the email or phone of the account it was saved to. */
export async function findQuoteAction(_: { error?: string; ref?: string } | undefined, fd: FormData): Promise<{ error?: string; ref?: string }> {
  const ref = String(fd.get("ref") ?? "").trim().toUpperCase().replace(/\s+/g, "");
  const contact = String(fd.get("contact") ?? "").trim().toLowerCase();
  const q = /^CNN-Q-[A-Z0-9]{6}$/.test(ref) ? await db.get("quotes", { ref }) : null;
  if (!q) return { error: "We couldn't find that reference. It looks like CNN-Q-7K3P9A." };
  if (q.user_id) {
    const p = await db.get("profiles", { id: q.user_id });
    const digits = (s: string) => s.replace(/\D/g, "").replace(/^0/, "234");
    const ok = p && (p.email === contact || (digits(contact).length >= 10 && digits(p.phone).endsWith(digits(contact).slice(-10))));
    if (!ok) return { error: "That email or phone doesn't match the account this quote was saved to." };
  }
  return { ref: q.ref };
}

/** "Remind me about this quote": only with the client's consent; at most two reminders (after 2 and 6 days), stop at any time. */
export async function quoteFollowupAction(_: { error?: string; ok?: string } | undefined, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const ref = String(fd.get("ref") ?? "").trim();
  const q = await db.get("quotes", { ref });
  if (!q) return { error: "Quote not found." };
  if (fd.get("stop") === "1") {
    await db.update("quotes", { id: q.id }, { followup_opt_in: false });
    return { ok: "Done. We won't send reminders about this quote." };
  }
  if (!fd.get("consent")) return { error: "Tick the box to agree to the reminders." };
  const user = await getUser();
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  if (!user && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter the email to send the reminders to." };
  const source = cleanSource(fd.get("source"));
  await db.update("quotes", { id: q.id }, { followup_opt_in: true, followup_email: user ? "" : email, ...(source ? { source } : {}), ...(user && !q.user_id ? { user_id: user.id } : {}) });
  return { ok: "Thanks. We'll remind you in 2 days and again in 6 days if you haven't booked. You can stop the reminders here at any time." };
}
