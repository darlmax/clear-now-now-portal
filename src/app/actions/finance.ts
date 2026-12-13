"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decideApproval, requestApproval } from "@/lib/approvals";
import { audit } from "@/lib/audit";
import { permOrError, requireStaff, requireUser } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { payment } from "@/lib/factory";
import { fetchMarketRate, proposeFx, FX_KINDS, FX_LABEL, fxCurrency } from "@/lib/fx";
import { notifyClient, notifyFileStaff } from "@/lib/notify";
import { getShipmentFor, touchShipment } from "@/lib/portal";
import { setting } from "@/lib/settings";
import { saveUpload } from "@/lib/storage";
import type { FxKind, PayStage } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 1000) => String(fd.get(k) ?? "").trim().slice(0, max);
const file = (fd: FormData, k = "file") => {
  const f = fd.get(k);
  return f instanceof File && f.size > 0 ? f : null;
};
const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const refresh = (id?: string | null) => {
  if (id) {
    revalidatePath(`/admin/shipments/${id}`);
    revalidatePath(`/shipments/${id}`);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/finance");
};
async function upload(shipmentId: string, fd: FormData, k = "file") {
  const f = file(fd, k);
  if (!f) return null;
  return saveUpload(shipmentId, f);
}

/**
 * Extra bill or Customs debit note. Needs a reason and the official document, then a second
 * person's approval. If the agreement doesn't already allow it, the client must accept it too.
 */
export async function requestExtraBillAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("bills.raise");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const kind = fd.get("kind") === "debit_note" ? "debit_note" : "extra";
  const pay = Number(fd.get("pay_stage")) as PayStage;
  const amount = Math.round(Number(fd.get("amount")));
  const label = str(fd, "label", 250);
  const reason = str(fd, "reason");
  if (![1, 2, 3, 4].includes(pay) || !(amount > 0) || !label) return { error: "Choose the payment stage, amount and what it is for." };
  if (reason.length < 10) return { error: "Explain why this charge is needed (the client will see it)." };
  let ev;
  try {
    ev = await upload(s.id, fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!ev) return { error: "Attach the official supporting document (debit note, invoice or receipt)." };
  const contractual = kind === "debit_note" || fd.get("contractual") === "on";
  const days = await setting("bill_due_days", 3);
  const p = payment({
    id: uid(),
    shipment_id: s.id,
    pay_stage: pay,
    kind,
    label,
    amount_ngn: amount,
    status: "pending_approval",
    reason,
    evidence_path: ev.path,
    contractual,
    created_by: a.user.id,
    due_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    created_at: nowIso(),
  });
  await db.insert("payments", p);
  await requestApproval(a.user, { kind: "extra_bill", summary: `${s.ref}: ${kind === "debit_note" ? "Debit note" : "Extra bill"} ${naira(amount)}, ${label}`, payload: { payment_id: p.id }, shipmentId: s.id, amount, reason, evidence: ev.path });
  refresh(s.id);
  return { ok: "Sent for approval. The client sees it only after a second person approves." };
}

/** Client accepts or queries an extra charge that the agreement didn't already cover. */
export async function clientExtraDecisionAction(fd: FormData) {
  const user = await requireUser();
  const p = await db.get("payments", { id: str(fd, "payment_id") });
  if (!p || p.status !== "awaiting_client") redirect("/dashboard");
  const s = await getShipmentFor(user, p.shipment_id);
  if (!s || s.user_id !== user.id) redirect("/dashboard");
  const accept = fd.get("decision") === "accept";
  const days = await setting("bill_due_days", 3);
  await db.update("payments", { id: p.id, status: "awaiting_client" }, accept ? { status: "due", client_decided_at: nowIso(), due_at: new Date(Date.now() + days * 86_400_000).toISOString() } : { status: "void", client_decided_at: nowIso() });
  await audit(user, accept ? "bill.client_accepted" : "bill.client_queried", "payment", p.id, { shipmentId: s.id, after: { amount_ngn: p.amount_ngn, label: p.label } });
  if (!accept) await touchShipment(s.id, { status: "issue" });
  await notifyFileStaff(s, `Extra charge ${accept ? "accepted" : "queried"} on ${s.ref}`, `${user.full_name} ${accept ? "accepted" : "queried"} "${p.label}" (${naira(p.amount_ngn)}).`, `/admin/shipments/${s.id}`, "shipments.assign", ["payments.confirm"]);
  refresh(s.id);
  redirect(`/shipments/${s.id}`);
}

/** Finance submits a bank transfer as paid, with the bank reference and proof. A second person approves. */
export async function submitTransferAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("payments.confirm");
  if ("error" in a) return a;
  const p = await db.get("payments", { id: str(fd, "payment_id") });
  if (!p || p.status !== "due") return { error: "That bill isn't open for payment." };
  const ref = str(fd, "bank_reference", 120);
  if (ref.length < 4) return { error: "Enter the bank's transfer reference." };
  const open = await db.list("approvals", { where: { kind: "manual_payment", status: "pending" } });
  if (open.some((x) => (x.payload as { payment_id?: string }).payment_id === p.id)) return { error: "This transfer is already waiting for approval." };
  let ev;
  try {
    ev = await upload(p.shipment_id, fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!ev) return { error: "Attach the bank statement line or transfer receipt." };
  const s = await db.get("shipments", { id: p.shipment_id });
  await requestApproval(a.user, { kind: "manual_payment", summary: `${s?.ref}: transfer of ${naira(p.amount_ngn)} for ${p.label}, ref ${ref}`, payload: { payment_id: p.id, bank_reference: ref }, shipmentId: p.shipment_id, amount: p.amount_ngn, reason: `Bank transfer received, reference ${ref}`, evidence: ev.path });
  refresh(p.shipment_id);
  return { ok: "Sent for approval. It shows as paid once a second person approves." };
}

/** A real cost with its receipt. Counts in quote-vs-actual once a second person approves it. */
export async function recordActualAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("costs.record");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const line_key = str(fd, "line_key", 60);
  const amount = Math.round(Number(fd.get("amount")));
  const supplier = str(fd, "supplier", 120);
  if (!line_key || !(amount >= 0)) return { error: "Choose a line and enter the real amount." };
  if (!supplier) return { error: "Name the supplier or authority paid." };
  let ev;
  try {
    ev = await upload(s.id, fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!ev) return { error: "Attach the receipt or invoice." };
  const existing = await db.get("cost_actuals", { shipment_id: s.id, line_key });
  if (existing?.status === "pending_approval") return { error: "A cost for this line is already waiting for approval." };
  if (existing?.supplier_paid_at) return { error: "This supplier has already been paid. Ask the owner to correct it." };
  const row = { amount_ngn: amount, receipt_path: ev.path, supplier, status: "pending_approval" as const, created_by: a.user.id, approved_by: null, updated_at: nowIso() };
  const id = existing?.id ?? uid();
  if (existing) await db.update("cost_actuals", { id }, row);
  else await db.insert("cost_actuals", { id, shipment_id: s.id, line_key, supplier_paid_at: null, supplier_paid_ref: null, ...row });
  await requestApproval(a.user, {
    kind: "actual_cost",
    summary: `${s.ref}: real cost ${naira(amount)} for ${line_key} (${supplier})${existing ? `, was ${naira(existing.amount_ngn)}` : ""}`,
    payload: { actual_id: id, before: existing ? existing.amount_ngn : null },
    shipmentId: s.id,
    amount,
    reason: str(fd, "note") || "Receipt attached",
    evidence: ev.path,
  });
  refresh(s.id);
  return { ok: "Recorded and sent for approval." };
}

/** Paying a supplier out of client funds: maker-checker. */
export async function requestSupplierPaymentAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("payments.confirm");
  if ("error" in a) return a;
  const act = await db.get("cost_actuals", { id: str(fd, "actual_id") });
  if (!act) return { error: "Cost not found." };
  if (act.status !== "approved") return { error: "The cost must be approved first." };
  if (act.supplier_paid_at) return { error: "Already paid." };
  const ref = str(fd, "reference", 120);
  if (!ref) return { error: "Enter the payment reference." };
  const s = await db.get("shipments", { id: act.shipment_id });
  await requestApproval(a.user, { kind: "supplier_payment", summary: `${s?.ref}: pay ${act.supplier} ${naira(act.amount_ngn)} (${act.line_key}), ref ${ref}`, payload: { actual_id: act.id, reference: ref }, shipmentId: act.shipment_id, amount: act.amount_ngn, reason: str(fd, "note") || `Supplier payment ${ref}`, evidence: act.receipt_path });
  refresh(act.shipment_id);
  return { ok: "Supplier payment sent for approval." };
}

/** Refund request (savings, overpayment, cancellation). Approved by a second person, then marked paid. */
export async function requestRefundAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("refunds.request");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const amount = Math.round(Number(fd.get("amount")));
  const reason = str(fd, "reason");
  if (!(amount > 0)) return { error: "Enter the refund amount." };
  if (reason.length < 10) return { error: "Explain the refund (the client sees this)." };
  const r = { id: uid(), shipment_id: s.id, amount_ngn: amount, reason, status: "pending_approval" as const, reference: null, requested_by: a.user.id, approved_by: null, paid_at: null, created_at: nowIso() };
  await db.insert("refunds", r);
  await requestApproval(a.user, { kind: "refund", summary: `${s.ref}: refund ${naira(amount)}`, payload: { refund_id: r.id }, shipmentId: s.id, amount, reason });
  refresh(s.id);
  return { ok: "Refund sent for approval." };
}

export async function markRefundPaidAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("approvals.finance");
  if ("error" in a) return a;
  const r = await db.get("refunds", { id: str(fd, "refund_id") });
  if (!r || r.status !== "approved") return { error: "Only an approved refund can be marked paid." };
  const ref = str(fd, "reference", 120);
  if (!ref) return { error: "Enter the bank reference of the refund." };
  const changed = await db.update("refunds", { id: r.id, status: "approved" }, { status: "paid", reference: ref, paid_at: nowIso() });
  if (!changed) return { error: "Already marked paid." };
  await audit(a.user, "refund.paid", "refund", r.id, { shipmentId: r.shipment_id, after: { amount_ngn: r.amount_ngn, reference: ref } });
  const s = await db.get("shipments", { id: r.shipment_id });
  if (s) await notifyClient(s.user_id, "refund_sent", { ref: s.ref, amount: naira(r.amount_ngn), reason: r.reason, reference: ref }, `/shipments/${s.id}`);
  refresh(r.shipment_id);
  return { ok: "Refund marked paid and the client told." };
}

export async function decideApprovalAction(_: R, fd: FormData): Promise<R> {
  const user = await requireStaff("/admin/approvals");
  const id = str(fd, "approval_id");
  const r = await decideApproval(user, id, fd.get("decision") === "approve", str(fd, "note"));
  const a = await db.get("approvals", { id });
  refresh(a?.shipment_id);
  revalidatePath("/admin/rates");
  return r;
}

/* ---------------- Exchange rates ---------------- */

export async function proposeFxAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("rates.propose");
  if ("error" in a) return a;
  const kind = str(fd, "kind") as FxKind;
  if (!FX_KINDS.includes(kind)) return { error: "Choose which rate." };
  const cur = fxCurrency(kind);
  const rate = Number(fd.get("rate"));
  const source = str(fd, "source", 250);
  const effective = str(fd, "effective_date", 10) || nowIso().slice(0, 10);
  const expires = str(fd, "expires_at", 10) || null;
  if (!(rate > 1 && rate < 100000)) return { error: `Enter the rate in naira per ${cur}.` };
  if (source.length < 4) return { error: "Say where the rate comes from (e.g. PAAR no., bank deal slip, CBN page)." };
  if (expires && expires < effective) return { error: "Expiry must be after the effective date." };
  const fx = await proposeFx({ kind, rate, source, effective_date: effective, expires_at: expires, by: a.user.id });
  await requestApproval(a.user, { kind: "fx_rate", summary: `${FX_LABEL[kind]}: ₦${rate.toLocaleString()} per ${cur === "USD" ? "US$" : cur} from ${effective}${expires ? ` to ${expires}` : ""}`, payload: { fx_id: fx.id, kind, rate }, reason: source });
  revalidatePath("/admin/rates");
  return { ok: "Proposed. It applies once a second person approves it." };
}

/** Fetches today's market rate and proposes it as the SUPPLIER rate only. Customs and customer rates are never touched. */
export async function proposeMarketFxAction(): Promise<R> {
  const a = await permOrError("rates.propose");
  if ("error" in a) return a;
  const m = await fetchMarketRate();
  if (!m.ok || !m.rate) return { error: m.message };
  const today = nowIso().slice(0, 10);
  const fx = await proposeFx({ kind: "supplier", rate: m.rate, source: "Market feed (open.er-api.com)", effective_date: today, expires_at: null, by: a.user.id });
  await requestApproval(a.user, { kind: "fx_rate", summary: `${FX_LABEL.supplier}: ₦${m.rate.toLocaleString()} per US$ (market feed)`, payload: { fx_id: fx.id, kind: "supplier", rate: m.rate }, reason: m.message });
  revalidatePath("/admin/rates");
  return { ok: `${m.message} Proposed as the supplier rate, waiting for approval.` };
}
