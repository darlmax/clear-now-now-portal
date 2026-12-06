"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PAYSTACK_SECRET_KEY, SITE_URL } from "@/lib/config";
import { db, nowIso, uid } from "@/lib/db";
import { notifyCustomer, notifyStaff } from "@/lib/notify";
import { markPaid } from "@/lib/payments";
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
  if (user.role !== "admin") await notifyStaff(`New document on ${s.ref}`, `${user.full_name} uploaded a document (${String(fd.get("kind") || "other")}).`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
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
  else await notifyStaff(`New message on ${s.ref}`, `${user.full_name} wrote: ${body}`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Sent." };
}

/** Starts a Paystack checkout for a due bill. With no Paystack key the payment is simulated. */
export async function payAction(fd: FormData) {
  const user = await requireUser();
  const p = await db.get("payments", { id: String(fd.get("payment_id")) });
  if (!p || p.status === "paid") redirect("/dashboard");
  const s = await getShipmentFor(user, p.shipment_id);
  if (!s) redirect("/dashboard");

  const reference = randomRef("CNN-PAY-", 10);
  await db.update("payments", { id: p.id }, { reference });

  if (!PAYSTACK_SECRET_KEY) {
    await markPaid({ ...p, reference }, "simulated", reference);
    redirect(`/shipments/${s.id}?paid=1`);
  }
  let url: string;
  try {
    url = await initializePayment({
    email: user.email,
    amountNgn: p.amount_ngn,
    reference,
    callbackUrl: `${SITE_URL}/api/paystack/callback`,
    metadata: { payment_id: p.id, shipment_id: s.id, shipment_ref: s.ref },
  });
  } catch (e) {
    console.error("paystack initialize failed", e);
    redirect(`/shipments/${s.id}?payerror=1`);
  }
  redirect(url);
}

/** Client accepts or declines the stage 3 firm quote. */
export async function firmQuoteDecisionAction(fd: FormData) {
  const user = await requireUser();
  const s = await getShipmentFor(user, String(fd.get("shipment_id")));
  if (!s || s.user_id !== user.id || s.firm_status !== "awaiting_client") redirect("/dashboard");
  const accept = fd.get("decision") === "accept";
  await touchShipment(s.id, { firm_status: accept ? "accepted" : "declined", firm_decided_at: nowIso(), status: accept ? s.status : "issue" });
  await db.insert("stage_events", {
    id: uid(),
    shipment_id: s.id,
    stage: 3,
    kind: accept ? "update" : "issue",
    note: accept ? `Client accepted the firm quote of ₦${Math.round(s.firm_total_ngn ?? 0).toLocaleString()}.` : "Client declined the firm quote. Our team will call to talk it through.",
    proof_path: null,
    proof_name: null,
    created_by: user.id,
    created_at: nowIso(),
  });
  await notifyStaff(`Firm quote ${accept ? "accepted" : "declined"} on ${s.ref}`, `${user.full_name} ${accept ? "accepted" : "declined"} the firm quote of ₦${Math.round(s.firm_total_ngn ?? 0).toLocaleString()}.`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  redirect(`/shipments/${s.id}`);
}
