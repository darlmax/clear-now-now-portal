import type { Message, Payment, PayStage, Shipment, StageEvent } from "./types";

/** Row builders with every field filled, so new columns never go missing on insert. */
export function stageEvent(p: Pick<StageEvent, "id" | "shipment_id" | "stage" | "kind" | "note" | "created_by" | "created_at"> & Partial<StageEvent>): StageEvent {
  return { proof_path: null, proof_name: null, actor_name: "", corrects_event_id: null, reason: null, ...p };
}

export function message(p: Pick<Message, "id" | "shipment_id" | "author_id" | "author_role" | "author_name" | "body" | "created_at"> & Partial<Message>): Message {
  return { stage: null, internal: false, ...p };
}

export function payment(p: Pick<Payment, "id" | "shipment_id" | "pay_stage" | "label" | "amount_ngn" | "due_at" | "created_at"> & Partial<Payment>): Payment {
  return {
    kind: "stage",
    status: "due",
    reference: "",
    paid_at: null,
    method: null,
    reason: null,
    evidence_path: null,
    contractual: true,
    bank_reference: null,
    created_by: null,
    approved_by: null,
    client_decided_at: null,
    last_reminder_at: null,
    ...p,
    pay_stage: p.pay_stage as PayStage,
  };
}

export function shipmentDefaults(): Omit<Shipment, "id" | "ref" | "user_id" | "quote_id" | "service" | "method" | "vehicle" | "consignee_name" | "phone" | "pickup_zip" | "delivery_address" | "created_at" | "updated_at"> {
  return {
    current_stage: 1,
    status: "active",
    terminal: null,
    vessel: null,
    shipping_line: null,
    bl_number: null,
    eta: null,
    arrived_at: null,
    firm_lines: null,
    firm_total_ngn: null,
    firm_status: "none",
    firm_note: null,
    firm_sent_at: null,
    firm_decided_at: null,
    port_alert_day: 0,
    review_status: "none",
    review_reasons: null,
    review_note: null,
    assigned_to: null,
    escalation_owner: null,
    agreement_version: "",
    agreed_at: null,
    free_days_terminal: null,
    free_days_line: null,
    container_returned_at: null,
    delay_reason: null,
    delay_party: null,
    revised_eta: null,
    last_doc_reminder_at: null,
  };
}
