"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { SITE_URL } from "@/lib/config";
import { updateFxFromFeed } from "@/lib/fx";
import { notifyCustomer, sendEmail, sendSms, sendWhatsApp } from "@/lib/notify";
import { markPaid } from "@/lib/payments";
import { touchShipment } from "@/lib/portal";
import { PAY_STAGES, stagesFor } from "@/lib/stages";
import { saveUpload } from "@/lib/storage";
import type { PayStage, Shipment, TableName } from "@/lib/types";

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

async function addBill(s: Shipment, pay: PayStage, amount: number, label: string) {
  const days = (await db.get("rate_settings", { key: "bill_due_days" }))?.value ?? 3;
  await db.insert("payments", {
    id: uid(),
    shipment_id: s.id,
    pay_stage: pay,
    label,
    amount_ngn: Math.round(amount),
    status: "due",
    reference: "",
    due_at: new Date(Date.now() + days * 86_400_000).toISOString(),
    paid_at: null,
    method: null,
    last_reminder_at: null,
    created_at: nowIso(),
  });
}

/** Completes the next stage. Proof is required: a stage turns green only with a receipt, photo or document. */
export async function completeStageAction(_: R, fd: FormData): Promise<R> {
  const admin = await requireAdmin();
  const s = await db.get("shipments", { id: String(fd.get("shipment_id")) });
  if (!s) return { error: "Shipment not found." };
  const stages = stagesFor(s.service);
  const next = stages.find((x) => x.no === s.current_stage + 1);
  if (!next) return { error: "All stages are complete." };
  if (next.no === 3 && s.firm_status !== "accepted")
    return { error: s.firm_status === "awaiting_client" ? "The client hasn't accepted the firm quote yet." : "Send the firm quote first (the panel above). Stage 3 completes once it is accepted." };
  const proof = file(fd);
  if (!proof) return { error: `Upload the proof for this stage: ${next.proof}.` };
  const note = String(fd.get("note") ?? "").trim();
  if (!note) return { error: "Write a short note the client will see." };

  let saved;
  try {
    saved = await saveUpload(s.id, proof);
  } catch (e) {
    return { error: (e as Error).message };
  }
  await db.insert("stage_events", {
    id: uid(),
    shipment_id: s.id,
    stage: next.no,
    kind: "completed",
    note,
    proof_path: saved.path,
    proof_name: saved.name,
    created_by: admin.id,
    created_at: nowIso(),
  });

  const patch: Partial<Shipment> = { current_stage: next.no };
  for (const k of ["terminal", "vessel"] as const) {
    const v = String(fd.get(k) ?? "").trim();
    if (v) patch[k] = v;
  }
  const eta = String(fd.get("eta") ?? "");
  if (eta) patch.eta = new Date(eta).toISOString();
  const arrived = String(fd.get("arrived_at") ?? "");
  if (arrived) patch.arrived_at = new Date(arrived).toISOString();
  else if (next.no === 9 && !s.arrived_at) patch.arrived_at = nowIso();
  if (next.no === stages[stages.length - 1].no) patch.status = "completed";
  await touchShipment(s.id, patch);

  const billAmount = Number(fd.get("bill_amount") || 0);
  if (next.pay && billAmount > 0) {
    await addBill(s, next.pay, billAmount, String(fd.get("bill_label") || PAY_STAGES[next.pay].covers));
  }

  await notifyCustomer(
    s.user_id,
    next.title,
    `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}: ${next.title}. ${note}${next.pay && billAmount > 0 ? ` Payment ${next.pay} of ₦${Math.round(billAmount).toLocaleString()} is now due.` : ""}`,
    `/shipments/${s.id}`,
  );
  refresh(s.id);
  return { ok: `Stage ${next.no} completed and the client notified.` };
}

export async function addUpdateAction(_: R, fd: FormData): Promise<R> {
  const admin = await requireAdmin();
  const s = await db.get("shipments", { id: String(fd.get("shipment_id")) });
  if (!s) return { error: "Shipment not found." };
  const note = String(fd.get("note") ?? "").trim();
  if (!note) return { error: "Write the update." };
  const kind = fd.get("kind") === "issue" ? "issue" : "update";
  let saved = null;
  const f = file(fd);
  if (f) {
    try {
      saved = await saveUpload(s.id, f);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const stage = Math.min(s.current_stage + 1, stagesFor(s.service).length);
  await db.insert("stage_events", {
    id: uid(),
    shipment_id: s.id,
    stage,
    kind,
    note,
    proof_path: saved?.path ?? null,
    proof_name: saved?.name ?? null,
    created_by: admin.id,
    created_at: nowIso(),
  });
  await touchShipment(s.id, kind === "issue" ? { status: "issue" } : {});
  await notifyCustomer(s.user_id, kind === "issue" ? "Action needed" : "Update", `${s.ref}: ${note}`, `/shipments/${s.id}`);
  refresh(s.id);
  return { ok: kind === "issue" ? "Issue raised and the client told." : "Update posted." };
}

export async function resolveIssueAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("shipment_id"));
  await touchShipment(id, { status: "active" });
  refresh(id);
}

export async function createBillAction(_: R, fd: FormData): Promise<R> {
  await requireAdmin();
  const s = await db.get("shipments", { id: String(fd.get("shipment_id")) });
  if (!s) return { error: "Shipment not found." };
  const pay = Number(fd.get("pay_stage")) as PayStage;
  const amount = Number(fd.get("amount"));
  const label = String(fd.get("label") ?? "").trim();
  if (![1, 2, 3, 4].includes(pay) || !(amount > 0) || !label) return { error: "Choose the payment stage, amount and what it is for." };
  await addBill(s, pay, amount, label);
  await notifyCustomer(s.user_id, "Payment due", `${s.ref}: ${label}, ₦${Math.round(amount).toLocaleString()} is due.`, `/shipments/${s.id}`);
  refresh(s.id);
  return { ok: "Bill sent to the client." };
}

/** For bank transfers confirmed outside Paystack. */
export async function markPaidAction(fd: FormData) {
  await requireAdmin();
  const p = await db.get("payments", { id: String(fd.get("payment_id")) });
  if (!p || p.status === "paid") return;
  await markPaid(p, "transfer", p.reference || `TRANSFER-${Date.now()}`);
  refresh(p.shipment_id);
}

/**
 * Stage 3 re-pricing. Staff enter the checked figures for each line. If the total moves by
 * more than the set threshold (5%) from the instant quote, the client must accept it in the
 * portal; otherwise it is confirmed straight away.
 */
export async function sendFirmQuoteAction(_: R, fd: FormData): Promise<R> {
  await requireAdmin();
  const s = await db.get("shipments", { id: String(fd.get("shipment_id")) });
  if (!s) return { error: "Shipment not found." };
  if (s.current_stage >= 3) return { error: "Stage 3 is already complete." };
  const q = await db.get("quotes", { id: s.quote_id });
  if (!q) return { error: "The quote for this file is missing." };
  const lines = [];
  for (const l of q.lines) {
    const v = Number(fd.get(`line_${l.key}`));
    if (!Number.isFinite(v) || v < 0) return { error: `Enter an amount for ${l.label}.` };
    lines.push({ ...l, ngn: Math.round(v) });
  }
  const total = lines.reduce((a, l) => a + l.ngn, 0);
  const threshold = (await db.get("rate_settings", { key: "reprice_threshold_pct" }))?.value ?? 5;
  const change = q.total_ngn ? ((total - q.total_ngn) / q.total_ngn) * 100 : 0;
  const needsOk = Math.abs(change) > Number(threshold);
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
  await touchShipment(s.id, {
    firm_lines: lines,
    firm_total_ngn: total,
    firm_status: needsOk ? "awaiting_client" : "accepted",
    firm_note: note,
    firm_sent_at: nowIso(),
    firm_decided_at: needsOk ? null : nowIso(),
  });
  const pct = `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;
  await notifyCustomer(
    s.user_id,
    needsOk ? "Please review your firm quote" : "Firm quote confirmed",
    needsOk
      ? `${s.ref}: after checking your documents, the total is now ₦${total.toLocaleString()} (${pct} from your instant quote). Please review and accept it before payment 1.`
      : `${s.ref}: your firm quote is confirmed at ₦${total.toLocaleString()} (${pct} from your instant quote).`,
    `/shipments/${s.id}`,
  );
  refresh(s.id);
  return { ok: needsOk ? `Sent. The total moved ${pct}, so the client must accept it.` : `Confirmed (${pct}, within ${threshold}%). You can complete stage 3.` };
}

/* ---------------- Users and roles ---------------- */

export async function setRoleAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("user_id"));
  const role = fd.get("role") === "admin" ? "admin" : "customer";
  if (id === admin.id) return; // can't remove your own access by mistake
  await db.update("profiles", { id }, { role });
  revalidatePath("/admin/users");
}

/* ---------------- System checks ---------------- */

export async function testMessageAction(_: R, fd: FormData): Promise<R> {
  const admin = await requireAdmin();
  const channel = String(fd.get("channel"));
  const to = String(fd.get("to") ?? "").trim();
  if (!to) return { error: "Enter where to send the test." };
  const text = "Test message from your Clear Now Now portal. If you can read this, it works.";
  const r =
    channel === "email"
      ? await sendEmail(admin.id, to, "Clear Now Now test email", text)
      : channel === "whatsapp"
        ? await sendWhatsApp(admin.id, to, { name: admin.full_name.split(" ")[0] || "there", update: text, link: SITE_URL })
        : await sendSms(admin.id, to, text);
  revalidatePath("/admin/system");
  if (r.status === "sent") return { ok: "Sent. Check it arrived." };
  if (r.status === "simulated") return { ok: "Not sent for real: this channel has no key yet, so it was only logged below." };
  return { error: `Failed: ${r.detail ?? "unknown error"}` };
}

export async function fetchFxAction(): Promise<R> {
  await requireAdmin();
  const r = await updateFxFromFeed(true);
  revalidatePath("/admin/rates");
  return r.ok ? { ok: r.message } : { error: r.message };
}

export async function recordActualAction(_: R, fd: FormData): Promise<R> {
  await requireAdmin();
  const s = await db.get("shipments", { id: String(fd.get("shipment_id")) });
  if (!s) return { error: "Shipment not found." };
  const line_key = String(fd.get("line_key"));
  const amount = Number(fd.get("amount"));
  if (!line_key || !(amount >= 0)) return { error: "Choose a line and enter the real amount." };
  let receipt: string | null = null;
  const f = file(fd);
  if (f) {
    try {
      receipt = (await saveUpload(s.id, f)).path;
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const existing = await db.get("cost_actuals", { shipment_id: s.id, line_key });
  if (existing) await db.update("cost_actuals", { id: existing.id }, { amount_ngn: Math.round(amount), receipt_path: receipt ?? existing.receipt_path, updated_at: nowIso() });
  else await db.insert("cost_actuals", { id: uid(), shipment_id: s.id, line_key, amount_ngn: Math.round(amount), receipt_path: receipt, updated_at: nowIso() });
  await touchShipment(s.id);
  refresh(s.id);
  return { ok: "Actual recorded." };
}

/* ---------------- Rate tables ---------------- */

const EDITABLE: Partial<Record<TableName, string[]>> = {
  freight_lanes: ["us_port", "method", "size_class", "usd", "valid_until"],
  towing_zones: ["label", "zip_from", "zip_to", "us_port", "usd"],
  delivery_zones: ["name", "ngn", "sort"],
  reference_values: ["make", "model", "year_from", "year_to", "usd"],
};
const NUMERIC = new Set(["usd", "ngn", "sort", "zip_from", "zip_to", "year_from", "year_to"]);

export async function saveSettingsAction(_: R, fd: FormData): Promise<R> {
  await requireAdmin();
  const rows = await db.list("rate_settings");
  for (const r of rows) {
    const raw = fd.get(r.key);
    if (raw === null) continue;
    const v = Number(raw);
    if (!Number.isFinite(v) || v < 0) return { error: `${r.label}: enter a number.` };
    if (v !== Number(r.value)) await db.update("rate_settings", { key: r.key }, { value: v });
  }
  revalidatePath("/admin/rates");
  return { ok: "Saved. New quotes use these rates now." };
}

export async function saveTableAction(table: string, rows: Record<string, unknown>[]): Promise<R> {
  await requireAdmin();
  const cols = EDITABLE[table as TableName];
  if (!cols) return { error: "That table can't be edited here." };
  const t = table as "freight_lanes";
  const current = await db.list(t);
  const keep = new Set<string>();
  for (const raw of rows) {
    const row: Record<string, unknown> = {};
    for (const c of cols) {
      let v = raw[c];
      if (NUMERIC.has(c)) {
        v = Number(v);
        if (!Number.isFinite(v as number)) return { error: `Enter a number for ${c}.` };
      } else v = v === "" || v == null ? (c === "valid_until" ? null : "") : String(v).trim();
      row[c] = v;
    }
    const id = typeof raw.id === "string" && raw.id ? raw.id : uid();
    keep.add(id);
    if (current.some((c) => c.id === id)) await db.update(t, { id }, row as never);
    else await db.insert(t, { id, ...row } as never);
  }
  for (const c of current) if (!keep.has(c.id)) await db.remove(t, { id: c.id });
  revalidatePath("/admin/rates");
  return { ok: "Saved." };
}
