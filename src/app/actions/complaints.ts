"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { getUser, permOrError } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { notifyStaff, sendEmail } from "@/lib/notify";
import { randomRef } from "@/lib/portal";
import type { Complaint } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const COMPLAINT_CATEGORIES = ["Delay", "Charges or billing", "Damage or loss", "Documents", "Staff conduct", "Refund", "Other"];

/** A complaint or dispute gets a reference, an owner and a target reply time (one working day). */
export async function raiseComplaintAction(_: R, fd: FormData): Promise<R> {
  const user = await getUser();
  const name = str(fd, "name", 190) || user?.full_name || "";
  const email = (str(fd, "email", 190) || user?.email || "").toLowerCase();
  const phone = str(fd, "phone", 40) || user?.phone || "";
  const text = str(fd, "text");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter your name and email so we can reply." };
  if (text.length < 10) return { error: "Tell us what happened." };
  let shipment_id: string | null = null;
  const ref = str(fd, "file_ref", 32).toUpperCase();
  if (ref) {
    const s = await db.get("shipments", { ref });
    if (s && user && s.user_id === user.id) shipment_id = s.id;
  }
  const category = COMPLAINT_CATEGORIES.includes(str(fd, "category", 40)) ? str(fd, "category", 40) : "Other";
  const now = nowIso();
  const c: Complaint = {
    id: uid(),
    ref: randomRef("CNN-T-"),
    user_id: user?.id ?? null,
    shipment_id,
    name,
    email,
    phone,
    category,
    subject: str(fd, "subject", 200) || category,
    status: "open",
    priority: category === "Damage or loss" || category === "Refund" ? "high" : "normal",
    owner_id: null,
    thread: [{ at: now, by: name, staff: false, text }],
    due_at: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    resolved_at: null,
    created_at: now,
    updated_at: now,
  };
  await db.insert("complaints", c);
  await notifyStaff(`Complaint ${c.ref}: ${c.category}`, `${name}: ${text.slice(0, 300)}`, "/admin/complaints", "messages.client");
  await sendEmail(user?.id ?? null, email, `We received your complaint ${c.ref}`, `Hello ${name},\n\nYour complaint has the reference ${c.ref}. A named person will reply within one working day, and unresolved complaints go to a director within five working days.\n\nClear Now Now`);
  return { ok: `Received. Your reference is ${c.ref}. We reply within one working day.` };
}

export async function updateComplaintAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("messages.client");
  if ("error" in a) return a;
  const c = await db.get("complaints", { id: str(fd, "id", 64) });
  if (!c) return { error: "Not found." };
  const reply = str(fd, "reply");
  const status = (["open", "in_progress", "resolved", "closed"] as const).find((x) => x === fd.get("status")) ?? c.status;
  const owner_id = str(fd, "owner_id", 64) || c.owner_id;
  const now = nowIso();
  const thread = reply ? [...c.thread, { at: now, by: a.user.full_name, staff: true, text: reply }] : c.thread;
  await db.update("complaints", { id: c.id }, { status, owner_id, thread, updated_at: now, resolved_at: status === "resolved" || status === "closed" ? (c.resolved_at ?? now) : null, due_at: reply && c.status === "open" ? new Date(Date.now() + 5 * 86_400_000).toISOString() : c.due_at });
  if (reply) await sendEmail(c.user_id, c.email, `Re: your complaint ${c.ref}`, `Hello ${c.name},\n\n${reply}\n\n${a.user.full_name}, Clear Now Now`);
  await audit(a.user, "complaint.updated", "complaint", c.id, { shipmentId: c.shipment_id, before: { status: c.status }, after: { status, owner_id, replied: !!reply } });
  revalidatePath("/admin/complaints");
  return { ok: reply ? "Reply sent and saved." : "Saved." };
}
