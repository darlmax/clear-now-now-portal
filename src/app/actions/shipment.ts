"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { DEMO_MODE, PAYSTACK_SECRET_KEY, SITE_URL } from "@/lib/config";
import { db, nowIso, uid } from "@/lib/db";
import { notifyCustomer } from "@/lib/notify";
import { initializePayment } from "@/lib/paystack";
import { getShipmentFor, randomRef, touchShipment } from "@/lib/portal";
import { saveUpload } from "@/lib/storage";

type R = { error?: string; ok?: string } | undefined;

export async function uploadDocAction(_: R, fd: FormData): Promise<R> {
  const user = await requireUser();
  const s = await getShipmentFor(user, String(fd.get("shipment_id")));
  if (!s) return { error: "File not found." };
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a file to upload." };
  try {
    const saved = await saveUpload(s.id, file);
    await db.insert("documents", { id: uid(), shipment_id: s.id, kind: String(fd.get("kind") || "other"), name: saved.name, path: saved.path, uploaded_by: user.id, created_at: nowIso() });
    await touchShipment(s.id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath(`/shipments/${s.id}`);
  return { ok: "Uploaded. Our team will check it." };
}

export async function sendMessageAction(_: R, fd: FormData): Promise<R> {
  const user = await requireUser();
  const s = await getShipmentFor(user, String(fd.get("shipment_id")));
  if (!s) return { error: "File not found." };
  const body = String(fd.get("body") ?? "").trim().slice(0, 2000);
  if (!body) return { error: "Write a message first." };
  const stageRaw = Number(fd.get("stage"));
  await db.insert("messages", {
    id: uid(),
    shipment_id: s.id,
    stage: stageRaw || s.current_stage,
    author_id: user.id,
    author_role: user.role,
    author_name: user.full_name,
    body,
    created_at: nowIso(),
  });
  await touchShipment(s.id);
  if (user.role === "admin") await notifyCustomer(s.user_id, "New message", `New message from the Clear Now Now team about ${s.ref}.`, `/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Sent." };
}

/** Starts a Paystack checkout for a due bill. In demo mode the bill is marked paid at once. */
export async function payAction(fd: FormData) {
  const user = await requireUser();
  const p = await db.get("payments", { id: String(fd.get("payment_id")) });
  if (!p || p.status === "paid") redirect("/dashboard");
  const s = await getShipmentFor(user, p.shipment_id);
  if (!s) redirect("/dashboard");

  const reference = randomRef("CNN-PAY-", 10);
  await db.update("payments", { id: p.id }, { reference });

  if (DEMO_MODE || !PAYSTACK_SECRET_KEY) {
    await db.update("payments", { id: p.id }, { status: "paid", paid_at: nowIso() });
    await notifyCustomer(s.user_id, "Payment received", `We received your payment for ${p.label} on ${s.ref}. Thank you.`, `/shipments/${s.id}`);
    redirect(`/shipments/${s.id}?paid=1`);
  }
  const url = await initializePayment({
    email: user.email,
    amountNgn: p.amount_ngn,
    reference,
    callbackUrl: `${SITE_URL}/api/paystack/callback`,
    metadata: { payment_id: p.id, shipment_id: s.id, shipment_ref: s.ref },
  });
  redirect(url);
}
