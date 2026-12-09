"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { PAYSTACK_SECRET_KEY, SIMULATE_PAYMENTS, SITE_URL } from "@/lib/config";
import { db, nowIso, uid } from "@/lib/db";
import { message, stageEvent } from "@/lib/factory";
import { notifyClient, notifyStaff, sendEmail } from "@/lib/notify";
import { markPaid } from "@/lib/payments";
import { initializePayment } from "@/lib/paystack";
import { getShipmentFor, randomRef, touchShipment } from "@/lib/portal";
import { can, isStaff } from "@/lib/roles";
import { docChecklist } from "@/lib/stages";
import { saveUpload } from "@/lib/storage";

type R = { error?: string; ok?: string } | undefined;

export async function uploadDocAction(_: R, fd: FormData): Promise<R> {
  const user = await requireUser();
  const s = await getShipmentFor(user, String(fd.get("shipment_id")));
  if (!s) return { error: "File not found." };
  if (isStaff(user.role) && !can(user.role, "docs.sensitive")) return { error: "Your role can't upload client documents." };
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a file to upload." };
  const allowed = new Set([...docChecklist(s.service, s.cargo).map((d) => d.kind), "other"]);
  const kind = allowed.has(String(fd.get("kind"))) ? String(fd.get("kind")) : "other";
  try {
    const saved = await saveUpload(s.id, file);
    await db.insert("documents", { id: uid(), shipment_id: s.id, kind, name: saved.name, path: saved.path, uploaded_by: user.id, encrypted: true, purged_at: null, created_at: nowIso(), review_status: "pending", review_reason: null, reviewed_by: null, reviewed_at: null });
    await touchShipment(s.id);
    await audit(user, "document.uploaded", "document", saved.path, { shipmentId: s.id, after: { kind, name: saved.name } });
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!isStaff(user.role)) await notifyStaff(`New document on ${s.ref}`, `${user.full_name} uploaded a document (${kind}).`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Uploaded and stored encrypted. Our team will check it." };
}

/** Staff check of one uploaded file: checked, or rejected with a reason the client sees. */
export async function reviewDocAction(_: R, fd: FormData): Promise<R> {
  const user = await requireUser();
  if (!isStaff(user.role) || !can(user.role, "docs.sensitive")) return { error: "Your role can't check documents." };
  const doc = await db.get("documents", { id: String(fd.get("doc_id")) });
  if (!doc) return { error: "Document not found." };
  const s = await getShipmentFor(user, doc.shipment_id);
  if (!s) return { error: "File not found." };
  const decision = fd.get("decision") === "rejected" ? "rejected" : "checked";
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 400);
  if (decision === "rejected" && reason.length < 5) return { error: "Say why, so the client knows what to send instead." };
  const after = { review_status: decision, review_reason: decision === "rejected" ? reason : null, reviewed_by: user.id, reviewed_at: nowIso() } as const;
  await db.update("documents", { id: doc.id }, after);
  await audit(user, `document.${decision}`, "document", doc.path, { shipmentId: s.id, before: { review_status: doc.review_status }, after: { ...after, kind: doc.kind, name: doc.name } });
  if (decision === "rejected") {
    const label = docChecklist(s.service, s.cargo).find((d) => d.kind === doc.kind)?.label.split(" (")[0].split(".")[0] ?? "document";
    await notifyClient(s.user_id, "doc_rejected", { ref: s.ref, doc: label.toLowerCase(), reason: reason.endsWith(".") ? reason : `${reason}.` }, `/shipments/${s.id}#documents`);
  }
  await touchShipment(s.id);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: decision === "checked" ? "Marked as checked." : "Rejected. The client has been asked for a new copy." };
}

/** Client message, staff reply, or (staff only) an internal note the client never sees. */
export async function sendMessageAction(_: R, fd: FormData): Promise<R> {
  const user = await requireUser();
  const s = await getShipmentFor(user, String(fd.get("shipment_id")));
  if (!s) return { error: "File not found." };
  const body = String(fd.get("body") ?? "").trim().slice(0, 2000);
  if (!body) return { error: "Write a message first." };
  const staff = isStaff(user.role);
  const internal = staff && fd.get("internal") === "on";
  if (staff && !can(user.role, internal ? "notes.internal" : "messages.client")) return { error: "Your role can't do this." };
  const stageRaw = Number(fd.get("stage"));
  await db.insert(
    "messages",
    message({ id: uid(), shipment_id: s.id, stage: stageRaw || s.current_stage, author_id: user.id, author_role: user.role, author_name: user.full_name, body, internal, created_at: nowIso() }),
  );
  await touchShipment(s.id);
  if (internal) {
    // Internal notes reach the file owner and escalation owner, never the client.
    const to = [s.assigned_to, s.escalation_owner].filter((x): x is string => !!x && x !== user.id);
    for (const id of to) {
      const p = await db.get("profiles", { id });
      if (p?.active) await sendEmail(null, p.email, `[Clear Now Now staff] Internal note on ${s.ref}`, `${user.full_name}: ${body}\n\nOpen the file: ${SITE_URL}/admin/shipments/${s.id}`);
    }
  } else if (staff) await notifyClient(s.user_id, "new_message", { ref: s.ref }, `/shipments/${s.id}`);
  else await notifyStaff(`New message on ${s.ref}`, `${user.full_name} wrote: ${body}`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: internal ? "Internal note saved (not visible to the client)." : "Sent." };
}

/** Starts a Paystack checkout for a due bill. Simulated only on a test site with no Paystack key. */
export async function payAction(fd: FormData) {
  const user = await requireUser();
  const p = await db.get("payments", { id: String(fd.get("payment_id")) });
  if (!p || p.status !== "due") redirect("/dashboard");
  const s = await getShipmentFor(user, p.shipment_id);
  if (!s || s.user_id !== user.id) redirect("/dashboard");

  const reference = randomRef("CNN-PAY-", 10);
  await db.update("payments", { id: p.id, status: "due" }, { reference });

  if (!PAYSTACK_SECRET_KEY) {
    if (!SIMULATE_PAYMENTS) redirect(`/shipments/${s.id}?payerror=1`);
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
  await db.insert(
    "stage_events",
    stageEvent({
      id: uid(),
      shipment_id: s.id,
      stage: 3,
      kind: accept ? "update" : "issue",
      note: accept ? `Client accepted the firm quote of ₦${Math.round(s.firm_total_ngn ?? 0).toLocaleString()}.` : "Client declined the firm quote. Our team will call to talk it through.",
      created_by: user.id,
      actor_name: user.full_name,
      created_at: nowIso(),
    }),
  );
  await audit(user, accept ? "firm_quote.accepted" : "firm_quote.declined", "shipment", s.id, { shipmentId: s.id, after: { total: s.firm_total_ngn } });
  await notifyStaff(`Firm quote ${accept ? "accepted" : "declined"} on ${s.ref}`, `${user.full_name} ${accept ? "accepted" : "declined"} the firm quote of ₦${Math.round(s.firm_total_ngn ?? 0).toLocaleString()}.`, `/admin/shipments/${s.id}`);
  revalidatePath(`/shipments/${s.id}`);
  redirect(`/shipments/${s.id}`);
}
