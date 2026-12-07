"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { permOrError } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { stageEvent, payment } from "@/lib/factory";
import { notifyCustomer, notifyStaff } from "@/lib/notify";
import { getRateBook, loadShipmentBundle, touchShipment } from "@/lib/portal";
import { computeQuote } from "@/lib/quote";
import { can } from "@/lib/roles";
import { getConfig, setting } from "@/lib/settings";
import { payStagesFor, stagesFor } from "@/lib/stages";
import { saveUpload } from "@/lib/storage";
import type { PayStage, Shipment } from "@/lib/types";
import { nextStage, unmetGates } from "@/lib/workflow";

type R = { error?: string; ok?: string } | undefined;

const refresh = (id: string) => {
  revalidatePath(`/admin/shipments/${id}`);
  revalidatePath(`/shipments/${id}`);
  revalidatePath("/admin");
};
const file = (fd: FormData, k = "file") => {
  const f = fd.get(k);
  return f instanceof File && f.size > 0 ? f : null;
};
const str = (fd: FormData, k: string, max = 1000) => String(fd.get(k) ?? "").trim().slice(0, max);
const vehicle = (s: Shipment) => `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`;

async function addStageBill(s: Shipment, pay: PayStage, amount: number, label: string, by: string) {
  const days = await setting("bill_due_days", 3);
  const p = payment({
    id: uid(),
    shipment_id: s.id,
    pay_stage: pay,
    label,
    amount_ngn: Math.round(amount),
    due_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    created_at: nowIso(),
    created_by: by,
    contractual: true,
  });
  await db.insert("payments", p);
  return p;
}

/**
 * Completes the next stage. Proof is required, the stage's payment and document gates must be
 * met (or overridden by an authorised user with a written reason), and the form carries the
 * stage it was opened for, so a double click or a second staff member can't complete it twice.
 */
export async function completeStageAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("stages.complete");
  if ("error" in a) return a;
  const me = a.user;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const next = nextStage(s);
  if (!next) return { error: "All stages are complete." };
  if (Number(fd.get("expected_stage")) !== next.no) return { error: "This file moved on since you opened it. Refresh the page." };

  const b = await loadShipmentBundle(s);
  const unmet = unmetGates(s, b, await getConfig("stage_gates"), next);
  const override = fd.get("override") === "on";
  const overrideReason = str(fd, "override_reason");
  const firmBlock = next.key === "firm_quote" && s.firm_status !== "accepted";
  if (unmet.length) {
    if (firmBlock) return { error: unmet[0] };
    if (!override) return { error: `Not yet: ${unmet.join(" ")}` };
    if (!can(me.role, "stages.override")) return { error: "Your role can't override a stage gate. Ask operations or the owner." };
    if (overrideReason.length < 10) return { error: "Write the reason for the exception (at least a sentence)." };
  }
  const proof = file(fd);
  if (!proof) return { error: `Upload the proof for this stage: ${next.proof}.` };
  const note = str(fd, "note");
  if (!note) return { error: "Write a short note the client will see." };

  let saved;
  try {
    saved = await saveUpload(s.id, proof);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const patch: Partial<Shipment> = { current_stage: next.no, updated_at: nowIso() };
  for (const k of ["terminal", "vessel", "shipping_line", "bl_number"] as const) {
    const v = str(fd, k, 120);
    if (v) patch[k] = v;
  }
  const eta = str(fd, "eta");
  if (eta) patch.eta = new Date(eta).toISOString();
  const arrived = str(fd, "arrived_at");
  if (arrived) patch.arrived_at = new Date(arrived).toISOString();
  else if (next.key === "arrived" && !s.arrived_at) patch.arrived_at = nowIso();
  if (next.key === "arrived") {
    const pt = await getConfig("port_times");
    const term = patch.terminal ?? s.terminal ?? "";
    patch.free_days_terminal = s.free_days_terminal ?? pt.terminals[term] ?? null;
    patch.free_days_line = s.free_days_line ?? pt.line_free_days;
  }
  if (next.no === stagesFor(s.service).length) patch.status = "completed";
  if (s.delay_reason && fd.get("clear_delay") === "on") Object.assign(patch, { delay_reason: null, delay_party: null, revised_eta: null });

  // Only moves on if nobody else moved it first.
  const moved = await db.update("shipments", { id: s.id, current_stage: s.current_stage }, patch);
  if (!moved) return { error: "Someone completed this stage a moment ago. Refresh the page." };

  await db.insert(
    "stage_events",
    stageEvent({ id: uid(), shipment_id: s.id, stage: next.no, kind: "completed", note, proof_path: saved.path, proof_name: saved.name, created_by: me.id, actor_name: me.full_name, created_at: nowIso() }),
  );
  if (unmet.length && override) {
    await db.insert("stage_events", stageEvent({ id: uid(), shipment_id: s.id, stage: next.no, kind: "override", note: `Completed before: ${unmet.join(" ")}`, reason: overrideReason, created_by: me.id, actor_name: me.full_name, created_at: nowIso() }));
    await audit(me, "stage.override", "shipment", s.id, { shipmentId: s.id, after: { stage: next.no, unmet }, reason: overrideReason });
    await notifyStaff(`Stage gate overridden on ${s.ref}`, `${me.full_name} completed "${next.title}" before: ${unmet.join(" ")} Reason: ${overrideReason}`, `/admin/shipments/${s.id}`, "users.manage");
  }
  await audit(me, "stage.completed", "shipment", s.id, { shipmentId: s.id, before: { current_stage: s.current_stage }, after: { current_stage: next.no, title: next.title } });

  const billAmount = Number(fd.get("bill_amount") || 0);
  let billNote = "";
  if (next.pay && billAmount > 0) {
    if (b.payments.some((p) => p.kind === "stage" && p.pay_stage === next.pay && p.status !== "void")) billNote = "";
    else {
      const p = await addStageBill(s, next.pay, billAmount, str(fd, "bill_label", 250) || payStagesFor(s.service)[next.pay].covers, me.id);
      await audit(me, "bill.stage_raised", "payment", p.id, { shipmentId: s.id, after: { pay_stage: p.pay_stage, amount_ngn: p.amount_ngn, label: p.label } });
      billNote = ` Payment ${next.pay} of ₦${Math.round(billAmount).toLocaleString()} is now due.`;
    }
  }

  await notifyCustomer(s.user_id, next.title, `${vehicle(s)}: ${next.title}. ${note}${billNote}`, `/shipments/${s.id}`);
  refresh(s.id);
  return { ok: `Stage ${next.no} completed and the client notified.` };
}

/** Authorised correction of an earlier stage record. The original stays in the history. */
export async function correctStageAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("stages.correct");
  if ("error" in a) return a;
  const ev = await db.get("stage_events", { id: str(fd, "event_id") });
  if (!ev) return { error: "Record not found." };
  const note = str(fd, "note");
  const reason = str(fd, "reason");
  if (!note) return { error: "Write the corrected note." };
  if (reason.length < 5) return { error: "Say why it is being corrected." };
  let saved = null;
  const f = file(fd);
  if (f) {
    try {
      saved = await saveUpload(ev.shipment_id, f);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const c = stageEvent({
    id: uid(),
    shipment_id: ev.shipment_id,
    stage: ev.stage,
    kind: "correction",
    note,
    proof_path: saved?.path ?? ev.proof_path,
    proof_name: saved?.name ?? ev.proof_name,
    created_by: a.user.id,
    actor_name: a.user.full_name,
    corrects_event_id: ev.id,
    reason,
    created_at: nowIso(),
  });
  await db.insert("stage_events", c);
  await audit(a.user, "stage.corrected", "stage_event", ev.id, { shipmentId: ev.shipment_id, before: { note: ev.note, proof: ev.proof_name }, after: { note, proof: c.proof_name }, reason });
  await touchShipment(ev.shipment_id);
  refresh(ev.shipment_id);
  return { ok: "Correction saved. The original record is kept in the history." };
}

/** Client-visible update, issue or delay notice. Delays record reason, responsible party and revised ETA. */
export async function addUpdateAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("updates.post");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const note = str(fd, "note");
  if (!note) return { error: "Write the update." };
  const kind = fd.get("kind") === "issue" ? "issue" : fd.get("kind") === "delay" ? "delay" : "update";
  let saved = null;
  const f = file(fd);
  if (f) {
    try {
      saved = await saveUpload(s.id, f);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const party = str(fd, "delay_party", 80);
  const revised = str(fd, "revised_eta");
  if (kind === "delay" && (!party || !revised)) return { error: "For a delay, say who is responsible and the revised date." };
  const stage = Math.min(s.current_stage + 1, stagesFor(s.service).length);
  await db.insert(
    "stage_events",
    stageEvent({ id: uid(), shipment_id: s.id, stage, kind, note, proof_path: saved?.path ?? null, proof_name: saved?.name ?? null, created_by: a.user.id, actor_name: a.user.full_name, reason: kind === "delay" ? `${party}; revised ${revised}` : null, created_at: nowIso() }),
  );
  const patch: Partial<Shipment> = kind === "issue" ? { status: "issue" } : kind === "delay" ? { delay_reason: note, delay_party: party, revised_eta: new Date(revised).toISOString() } : {};
  await touchShipment(s.id, patch);
  await audit(a.user, `shipment.${kind}`, "shipment", s.id, { shipmentId: s.id, after: { note, ...patch } });
  await notifyCustomer(
    s.user_id,
    kind === "issue" ? "Action needed" : kind === "delay" ? "Delay on your file" : "Update",
    kind === "delay" ? `${s.ref}: ${note} Responsible: ${party}. New estimated date: ${new Date(revised).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.` : `${s.ref}: ${note}`,
    `/shipments/${s.id}`,
  );
  refresh(s.id);
  return { ok: kind === "issue" ? "Issue raised and the client told." : kind === "delay" ? "Delay recorded and the client told." : "Update posted." };
}

export async function resolveIssueAction(fd: FormData) {
  const a = await permOrError("updates.post");
  if ("error" in a) return;
  const id = str(fd, "shipment_id");
  const what = str(fd, "what");
  await touchShipment(id, what === "delay" ? { delay_reason: null, delay_party: null, revised_eta: null } : { status: "active" });
  await audit(a.user, what === "delay" ? "shipment.delay_cleared" : "shipment.issue_resolved", "shipment", id, { shipmentId: id });
  refresh(id);
}

/**
 * Stage 3 re-pricing. Refused while any rate the quote needs is expired or unverified
 * (the client can still see the indicative estimate), or while manual review is open.
 */
export async function sendFirmQuoteAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("firmquote.send");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const firmNo = stagesFor(s.service).find((x) => x.key === "firm_quote")!.no;
  if (s.current_stage >= firmNo) return { error: "The firm quote stage is already complete." };
  if (s.review_status === "pending" || s.review_status === "rejected") return { error: "The licensed agent's manual review must be cleared first." };
  const q = await db.get("quotes", { id: s.quote_id });
  if (!q) return { error: "The quote for this file is missing." };
  const now = computeQuote(q.input, await getRateBook());
  if (now.ok && now.indicative) return { error: `A firm quote can't go out yet: ${now.warnings.join(" ")} Approve current rates in Admin > Rates first.` };
  const lines = [];
  for (const l of q.lines) {
    const v = Number(fd.get(`line_${l.key}`));
    if (!Number.isFinite(v) || v < 0) return { error: `Enter an amount for ${l.label}.` };
    lines.push({ ...l, ngn: Math.round(v), ...(l.upfront != null && l.ngn ? { upfront: Math.round((l.upfront * v) / l.ngn) } : {}) });
  }
  const total = lines.reduce((x, l) => x + l.ngn, 0);
  const threshold = await setting("reprice_threshold_pct", 5);
  const change = q.total_ngn ? ((total - q.total_ngn) / q.total_ngn) * 100 : 0;
  const needsOk = Math.abs(change) > threshold;
  const note = str(fd, "note") || null;
  await touchShipment(s.id, {
    firm_lines: lines,
    firm_total_ngn: total,
    firm_status: needsOk ? "awaiting_client" : "accepted",
    firm_note: note,
    firm_sent_at: nowIso(),
    firm_decided_at: needsOk ? null : nowIso(),
  });
  await audit(a.user, "firm_quote.sent", "shipment", s.id, { shipmentId: s.id, before: { total: q.total_ngn }, after: { total, change_pct: Number(change.toFixed(2)), needs_client_ok: needsOk }, reason: note });
  const pct = `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;
  await notifyCustomer(
    s.user_id,
    needsOk ? "Please review your firm quote" : "Firm quote confirmed",
    needsOk
      ? `${s.ref}: after checking your documents, the total is now ₦${total.toLocaleString()} (${pct} from your instant quote). Please review and accept it before Payment 1.`
      : `${s.ref}: your firm quote is confirmed at ₦${total.toLocaleString()} (${pct} from your instant quote).`,
    `/shipments/${s.id}`,
  );
  refresh(s.id);
  return { ok: needsOk ? `Sent. The total moved ${pct}, so the client must accept it.` : `Confirmed (${pct}, within ${threshold}%). You can complete the firm quote stage.` };
}

/** Licensed agent clears (or fails) the manual review of an unusual vehicle, title or class. */
export async function reviewAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("review.clear");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const decision = fd.get("decision") === "cleared" ? "cleared" : "rejected";
  const note = str(fd, "note");
  if (note.length < 5) return { error: "Write what you checked and found." };
  await touchShipment(s.id, { review_status: decision, review_note: note });
  await audit(a.user, `review.${decision}`, "shipment", s.id, { shipmentId: s.id, before: { review_status: s.review_status }, after: { review_status: decision }, reason: note });
  if (decision === "rejected") {
    await touchShipment(s.id, { status: "issue" });
    await notifyCustomer(s.user_id, "We need to talk about your file", `${s.ref}: our licensed agent could not pass the checks on this vehicle: ${note} We'll call you to agree next steps.`, `/shipments/${s.id}`);
  }
  refresh(s.id);
  return { ok: decision === "cleared" ? "Review cleared." : "Review failed: the client has been told." };
}

export async function assignAction(fd: FormData) {
  const a = await permOrError("shipments.assign");
  if ("error" in a) return;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return;
  const patch = { assigned_to: str(fd, "assigned_to") || null, escalation_owner: str(fd, "escalation_owner") || null };
  await touchShipment(s.id, patch);
  await audit(a.user, "shipment.assigned", "shipment", s.id, { shipmentId: s.id, before: { assigned_to: s.assigned_to, escalation_owner: s.escalation_owner }, after: patch });
  refresh(s.id);
}

/** Port time details: free days at this terminal and line, and when the empty container went back. */
export async function portTimesAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("updates.post");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id") });
  if (!s) return { error: "Shipment not found." };
  const n = (k: string) => (str(fd, k) === "" ? null : Math.max(0, Math.round(Number(fd.get(k)))));
  const returned = str(fd, "container_returned_at");
  const patch = { free_days_terminal: n("free_days_terminal"), free_days_line: n("free_days_line"), container_returned_at: returned ? new Date(returned).toISOString() : null };
  await touchShipment(s.id, patch);
  await audit(a.user, "shipment.port_times", "shipment", s.id, { shipmentId: s.id, before: { free_days_terminal: s.free_days_terminal, free_days_line: s.free_days_line, container_returned_at: s.container_returned_at }, after: patch });
  refresh(s.id);
  return { ok: "Saved." };
}
