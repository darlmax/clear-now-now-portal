import type { ShipmentBundle } from "./portal";
import type { PortTimes } from "./settings";
import { docChecklist, gatesFor, payStagesFor, stagesFor, weClear, type GateConfig, type Party, type StageDef } from "./stages";
import type { Payment, Shipment } from "./types";

const DAY = 86_400_000;
const addDays = (iso: string | Date, n: number) => new Date(new Date(iso).getTime() + n * DAY).toISOString();

export const nextStage = (s: Shipment): StageDef | null => stagesFor(s.service, s.cargo).find((x) => x.no === s.current_stage + 1) ?? null;

/** What must be true before the next stage can complete. Empty list = clear to go. */
export function unmetGates(s: Shipment, b: Pick<ShipmentBundle, "payments" | "documents">, cfg: GateConfig | null | undefined, stage = nextStage(s)): string[] {
  if (!stage) return [];
  const gate = gatesFor(s.service, cfg, s.cargo)[stage.key];
  const out: string[] = [];
  if (stage.key === "firm_quote" && s.firm_status !== "accepted")
    out.push(s.firm_status === "awaiting_client" ? "The client hasn't accepted the firm quote yet." : "Send the firm quote first. It completes once accepted.");
  // Proof of delivery: the receiver's one-time code, signature and a photo, before the file can close.
  if ((stage.key === "delivered" || stage.key === "released_port") && !s.pod?.verified_at)
    out.push("Proof of delivery is not recorded yet: send the receiver's one-time code, then record their signature and a photo.");
  if (!gate) return out;
  const names = payStagesFor(s.service);
  for (const p of gate.pay) {
    const bills = b.payments.filter((x) => x.pay_stage === p && x.kind === "stage" && x.status !== "void");
    if (!bills.length) out.push(`Payment ${p} (${names[p].short}) has not been billed yet.`);
    else if (bills.some((x) => x.status !== "paid")) out.push(`Payment ${p} (${names[p].short}) is not paid yet.`);
  }
  const labels = Object.fromEntries(docChecklist(s.service, s.cargo).map((d) => [d.kind, d.label]));
  for (const kind of gate.docs) if (!b.documents.some((d) => d.kind === kind && !d.purged_at)) out.push(`Missing document: ${labels[kind] ?? kind}.`);
  if (gate.review && (s.review_status === "pending" || s.review_status === "rejected"))
    out.push(s.review_status === "rejected" ? "The licensed agent did not pass the manual review." : "Manual review by the licensed agent is still open.");
  return out;
}

export type NextAction = { title: string; party: Party; detail: string; amount: number | null; eta: string | null; urgent: boolean };

/** The client's "What happens next" card: who acts, amount due, estimated date. */
export function whatsNext(s: Shipment, b: Pick<ShipmentBundle, "payments" | "documents" | "events">): NextAction | null {
  if (s.status === "completed") return null;
  if (s.status === "cancelled") return { title: "File cancelled", party: "Clear Now Now", detail: "Message us if you have a question about this file.", amount: null, eta: null, urgent: false };
  const extra = b.payments.find((p) => p.status === "awaiting_client");
  if (extra) return { title: "Approve or query an extra charge", party: "You", detail: `${extra.label}: ${extra.reason ?? ""}`, amount: extra.amount_ngn, eta: null, urgent: true };
  if (s.firm_status === "awaiting_client") return { title: "Review and accept your firm quote", party: "You", detail: "Your price moved after we checked your documents. We need your OK before Payment 1.", amount: null, eta: null, urgent: true };
  const due = b.payments.filter((p) => p.status === "due");
  if (due.length) {
    const first = due.sort((a, c) => (a.due_at < c.due_at ? -1 : 1))[0];
    return { title: `Pay ${first.label}`, party: "You", detail: `Due by ${new Date(first.due_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. Paying on time keeps your shipment moving and avoids port storage.`, amount: due.reduce((a, p) => a + p.amount_ngn, 0), eta: first.due_at, urgent: new Date(first.due_at) < new Date() };
  }
  const next = nextStage(s);
  if (!next) return null;
  const missing = docChecklist(s.service, s.cargo).filter((d) => d.required && !b.documents.some((x) => x.kind === d.kind && !x.purged_at));
  if (next.key === "docs_checked" && missing.length)
    return { title: "Upload your documents", party: "You", detail: `Still needed: ${missing.map((d) => d.label.split(" (")[0].split(".")[0]).join(", ")}.`, amount: null, eta: null, urgent: true };
  const last = [...b.events].reverse().find((e) => e.kind === "completed");
  const eta = s.revised_eta ?? addDays(last?.created_at ?? new Date(), next.days);
  return { title: next.title, party: next.party, detail: s.delay_reason ? `Delayed: ${s.delay_reason}${s.delay_party ? ` (${s.delay_party})` : ""}.` : next.hint ?? "", amount: null, eta, urgent: false };
}

/** Estimated finish date (a target, not a promise): remaining stage days from the last completed stage. */
export function estimatedFinish(s: Shipment, b: Pick<ShipmentBundle, "events">) {
  if (s.status === "completed") return null;
  const remaining = stagesFor(s.service, s.cargo).filter((x) => x.no > s.current_stage).reduce((a, x) => a + x.days, 0);
  const last = [...b.events].reverse().find((e) => e.kind === "completed");
  return addDays(last?.created_at ?? new Date(), remaining);
}

export type PortClock = {
  day: number;
  storageFrom: string | null;
  demurrageFrom: string | null;
  storageDaysLeft: number | null;
  demurrageDaysLeft: number | null;
  detentionFrom: string | null;
  overtimeDays: number;
  overtimeConfirmed: boolean;
};

/** Port time: terminal storage, shipping-line demurrage and container detention, tracked separately. */
export function portClock(s: Shipment, pt: PortTimes, now = new Date()): PortClock | null {
  if (!weClear(s.service) || !s.arrived_at || s.status === "completed") return null;
  const released = stagesFor(s.service, s.cargo).find((x) => x.key === "terminal_release");
  if (released && s.current_stage >= released.no) return null;
  const termFree = s.free_days_terminal ?? pt.terminals[s.terminal ?? ""] ?? 3;
  const lineFree = s.free_days_line ?? pt.line_free_days;
  const day = Math.floor((now.getTime() - new Date(s.arrived_at).getTime()) / DAY);
  const storageFrom = addDays(s.arrived_at, termFree);
  const demurrageFrom = addDays(s.arrived_at, lineFree);
  return {
    day,
    storageFrom,
    demurrageFrom,
    storageDaysLeft: termFree - day,
    demurrageDaysLeft: lineFree - day,
    detentionFrom: s.method === "container" && !s.container_returned_at ? addDays(s.arrived_at, lineFree + pt.detention_free_days) : null,
    overtimeDays: pt.overtime_days,
    overtimeConfirmed: pt.confirmed,
  };
}

export const openBills = (ps: Payment[]) => ps.filter((p) => p.status === "due" || p.status === "awaiting_client");

/** "late" once storage or demurrage is running, "soon" within two days of it. */
export function clockLevel(c: PortClock | null): "late" | "soon" | "ok" | null {
  if (!c) return null;
  const left = Math.min(c.storageDaysLeft ?? 99, c.demurrageDaysLeft ?? 99);
  return left < 0 ? "late" : left <= 2 ? "soon" : "ok";
}
