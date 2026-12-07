import "server-only";
import { audit } from "./audit";
import { db, nowIso, uid } from "./db";
import { notifyCustomer, notifyStaff } from "./notify";
import { markPaid } from "./payments";
import { can, type Perm } from "./roles";
import type { Approval, ApprovalKind, Profile, TableName } from "./types";

export const APPROVAL_LABEL: Record<ApprovalKind, string> = {
  rate_change: "Rate change",
  fx_rate: "Exchange rate",
  manual_payment: "Bank transfer confirmation",
  extra_bill: "Extra bill / debit note",
  actual_cost: "Real cost",
  supplier_payment: "Supplier payment",
  refund: "Refund",
};

/** Which permission the checker needs for each kind. */
const CHECKER: Record<ApprovalKind, Perm> = {
  rate_change: "rates.approve",
  fx_rate: "rates.approve",
  manual_payment: "approvals.finance",
  extra_bill: "approvals.finance",
  actual_cost: "approvals.finance",
  supplier_payment: "approvals.finance",
  refund: "approvals.finance",
};

type Actor = Pick<Profile, "id" | "full_name" | "role">;

export async function requestApproval(
  actor: Actor,
  a: { kind: ApprovalKind; summary: string; payload: Record<string, unknown>; shipmentId?: string | null; amount?: number | null; reason: string; evidence?: string | null },
) {
  const row: Approval = {
    id: uid(),
    kind: a.kind,
    status: "pending",
    summary: a.summary.slice(0, 250),
    payload: a.payload,
    shipment_id: a.shipmentId ?? null,
    amount_ngn: a.amount ?? null,
    reason: a.reason,
    evidence_path: a.evidence ?? null,
    requested_by: actor.id,
    requested_name: actor.full_name,
    decided_by: null,
    decided_name: null,
    decision_note: null,
    decided_at: null,
    created_at: nowIso(),
  };
  await db.insert("approvals", row);
  await audit(actor, "approval.requested", "approval", row.id, { shipmentId: row.shipment_id, after: { kind: row.kind, summary: row.summary, amount: row.amount_ngn }, reason: a.reason });
  await notifyStaff(`Approval needed: ${APPROVAL_LABEL[a.kind]}`, `${actor.full_name} asks for approval: ${row.summary}. Reason: ${a.reason}`, "/admin/approvals", CHECKER[a.kind]);
  return row;
}

export function canDecide(user: Actor, a: Approval): string | null {
  if (a.status !== "pending") return "This request has already been decided.";
  if (!can(user.role, CHECKER[a.kind])) return "You don't have the right to approve this kind of request.";
  if (a.requested_by === user.id) return "A different person must approve your own request (maker-checker).";
  return null;
}

/** Approve or reject. Approval applies the change; rejection leaves everything as it was. */
export async function decideApproval(user: Actor, id: string, approve: boolean, note: string): Promise<{ error?: string; ok?: string }> {
  const a = await db.get("approvals", { id });
  if (!a) return { error: "Request not found." };
  const why = canDecide(user, a);
  if (why) return { error: why };
  if (!approve && !note.trim()) return { error: "Give a reason for rejecting." };
  // Claim it first so two approvers can't both apply it.
  const claimed = await db.update("approvals", { id, status: "pending" }, { status: approve ? "approved" : "rejected", decided_by: user.id, decided_name: user.full_name, decision_note: note || null, decided_at: nowIso() });
  if (!claimed) return { error: "Someone else decided this a moment ago." };
  try {
    if (approve) await apply(user, a);
    else await reject(user, a, note);
  } catch (e) {
    // Put it back so it can be retried; the audit records the failure.
    await db.update("approvals", { id }, { status: "pending", decided_by: null, decided_name: null, decided_at: null });
    await audit(user, "approval.failed", "approval", id, { shipmentId: a.shipment_id, reason: (e as Error).message });
    return { error: `Could not apply: ${(e as Error).message}` };
  }
  await audit(user, approve ? "approval.approved" : "approval.rejected", "approval", id, { shipmentId: a.shipment_id, after: { kind: a.kind, summary: a.summary }, reason: note || null });
  return { ok: approve ? "Approved and applied." : "Rejected." };
}

const EDITABLE_TABLES = new Set<TableName>(["freight_lanes", "towing_zones", "delivery_zones", "reference_values"]);

async function apply(user: Actor, a: Approval) {
  const p = a.payload as Record<string, unknown>;
  switch (a.kind) {
    case "rate_change": {
      if (p.target === "settings") {
        for (const c of p.changes as { key: string; field: string; after: unknown }[]) {
          const row = await db.get("rate_settings", { key: c.key });
          if (!row) continue;
          const patch: Record<string, unknown> = { [c.field]: c.after };
          if (c.field === "verified") {
            // Marking a rate verified records who and when.
            delete patch.verified;
            patch.verified_by = c.after ? user.full_name : null;
            patch.verified_at = c.after ? nowIso() : null;
          }
          await db.update("rate_settings", { key: c.key }, patch as never);
        }
      } else {
        const table = p.target as TableName;
        if (!EDITABLE_TABLES.has(table)) throw new Error("That table can't be changed this way.");
        const t = table as "freight_lanes";
        const rows = p.rows as Record<string, unknown>[];
        const current = await db.list(t);
        const keep = new Set<string>();
        for (const r of rows) {
          const rid = String(r.id);
          keep.add(rid);
          if (current.some((c) => c.id === rid)) await db.update(t, { id: rid }, r as never);
          else await db.insert(t, r as never);
        }
        for (const c of current) if (!keep.has(c.id)) await db.remove(t, { id: c.id });
      }
      return;
    }
    case "fx_rate": {
      await db.update("fx_rates", { id: String(p.fx_id) }, { status: "approved", approved_by: user.id, approved_at: nowIso() });
      return;
    }
    case "manual_payment": {
      const pay = await db.get("payments", { id: String(p.payment_id) });
      if (!pay) throw new Error("Bill not found.");
      if (pay.status === "paid") throw new Error("This bill is already paid.");
      await db.update("payments", { id: pay.id }, { approved_by: user.id, bank_reference: String(p.bank_reference ?? "") || null, evidence_path: (a.evidence_path ?? pay.evidence_path) || null });
      const ok = await markPaid(pay, "transfer", String(p.bank_reference ?? pay.reference));
      if (!ok) throw new Error("The bill changed while you were approving. Refresh and try again.");
      return;
    }
    case "extra_bill": {
      const pay = await db.get("payments", { id: String(p.payment_id) });
      if (!pay || pay.status !== "pending_approval") throw new Error("Bill not waiting for approval.");
      const next = pay.contractual ? "due" : "awaiting_client";
      await db.update("payments", { id: pay.id }, { status: next, approved_by: user.id });
      const s = await db.get("shipments", { id: pay.shipment_id });
      if (s)
        await notifyCustomer(
          s.user_id,
          next === "due" ? "Payment due" : "Please review an extra charge",
          next === "due"
            ? `${s.ref}: ${pay.label}, ₦${Math.round(pay.amount_ngn).toLocaleString()}. Reason: ${pay.reason}. The official document is in your portal.`
            : `${s.ref}: we need your approval for an extra charge of ₦${Math.round(pay.amount_ngn).toLocaleString()} (${pay.label}). Reason: ${pay.reason}. Please review it in your portal.`,
          `/shipments/${s.id}`,
        );
      return;
    }
    case "actual_cost": {
      await db.update("cost_actuals", { id: String(p.actual_id) }, { status: "approved", approved_by: user.id, updated_at: nowIso() });
      return;
    }
    case "supplier_payment": {
      const act = await db.get("cost_actuals", { id: String(p.actual_id) });
      if (!act) throw new Error("Cost not found.");
      if (act.status !== "approved") throw new Error("Approve the cost itself before paying the supplier.");
      await db.update("cost_actuals", { id: act.id }, { supplier_paid_at: nowIso(), supplier_paid_ref: String(p.reference ?? "") || null, approved_by: user.id });
      return;
    }
    case "refund": {
      await db.update("refunds", { id: String(p.refund_id) }, { status: "approved", approved_by: user.id });
      return;
    }
  }
}

async function reject(user: Actor, a: Approval, note: string) {
  const p = a.payload as Record<string, unknown>;
  if (a.kind === "fx_rate") await db.update("fx_rates", { id: String(p.fx_id) }, { status: "rejected" });
  if (a.kind === "extra_bill") await db.update("payments", { id: String(p.payment_id), status: "pending_approval" }, { status: "void" });
  if (a.kind === "actual_cost") await db.update("cost_actuals", { id: String(p.actual_id) }, { status: "rejected" });
  if (a.kind === "refund") await db.update("refunds", { id: String(p.refund_id) }, { status: "rejected" });
  if (a.kind === "manual_payment") {
    const pay = await db.get("payments", { id: String(p.payment_id) });
    if (pay) await notifyStaff(`Transfer not confirmed on a bill`, `${user.full_name} rejected the bank transfer for "${pay.label}": ${note}`, `/admin/shipments/${pay.shipment_id}`, "payments.confirm");
  }
}

export async function pendingApprovals() {
  return db.list("approvals", { where: { status: "pending" }, order: ["created_at", "asc"] });
}
