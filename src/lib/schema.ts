/**
 * MySQL / MariaDB schema. On start the portal creates any missing table and adds any
 * missing column (so an older staging database upgrades itself on restart). `npm run db:schema`
 * writes the same SQL to deploy/schema.sql for anyone who prefers to import it in phpMyAdmin.
 *
 * Dates are stored as ISO-8601 text (UTC), which sorts correctly and reads clearly.
 */
const ID = "VARCHAR(64) NOT NULL";
const REF = "VARCHAR(64) NULL";
const TS = "VARCHAR(32)";
const TSN = "VARCHAR(32) NULL";
const T = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const BOOL0 = "TINYINT(1) NOT NULL DEFAULT 0";
const BOOL1 = "TINYINT(1) NOT NULL DEFAULT 1";
const STR = (n: number, d = "") => `VARCHAR(${n}) NOT NULL DEFAULT '${d}'`;
const MONEY = "DECIMAL(16,2)";
const SUPPLIER_COLS: [string, string][] = [
  ["supplier", STR(120)],
  ["currency", STR(8, "USD")],
  ["valid_until", "VARCHAR(10) NULL"],
  ["exclusions", STR(255)],
  ["verified_at", TSN],
];

type Def = { pk?: string; cols: [string, string][]; keys?: string[] };

export const TABLE_DEFS: Record<string, Def> = {
  profiles: {
    cols: [
      ["id", ID],
      ["email", "VARCHAR(190) NOT NULL"],
      ["full_name", STR(190)],
      ["phone", STR(40)],
      ["role", STR(16, "customer")],
      ["account_type", STR(16, "individual")],
      ["whatsapp_opt_in", BOOL0],
      ["active", BOOL1],
      ["email_verified_at", TSN],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `profiles_email` (`email`)"],
  },
  credentials: {
    cols: [
      ["id", ID],
      ["email", "VARCHAR(190) NOT NULL"],
      ["hash", "VARCHAR(200) NOT NULL"],
      ["mfa_secret", "VARCHAR(255) NULL"],
      ["mfa_enabled", BOOL0],
      ["disabled", BOOL0],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `credentials_email` (`email`)"],
  },
  sessions: {
    cols: [
      ["id", ID],
      ["user_id", "VARCHAR(64) NOT NULL"],
      ["mfa_ok", BOOL0],
      ["expires_at", `${TS} NOT NULL`],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `sessions_user` (`user_id`)"],
  },
  auth_tokens: {
    cols: [
      ["id", ID],
      ["user_id", "VARCHAR(64) NOT NULL"],
      ["kind", "VARCHAR(16) NOT NULL"],
      ["expires_at", `${TS} NOT NULL`],
      ["created_at", `${TS} NOT NULL`],
    ],
  },
  quotes: {
    cols: [
      ["id", ID],
      ["ref", "VARCHAR(32) NOT NULL"],
      ["user_id", REF],
      ["input", "LONGTEXT NOT NULL"],
      ["lines", "LONGTEXT NOT NULL"],
      ["total_ngn", `${MONEY} NOT NULL`],
      ["low_ngn", `${MONEY} NOT NULL`],
      ["high_ngn", `${MONEY} NOT NULL`],
      ["fx_rate", "DECIMAL(12,4) NOT NULL"],
      ["fx_snapshot", "TEXT NULL"],
      ["us_port", "VARCHAR(80) NOT NULL"],
      ["indicative", BOOL0],
      ["warnings", "TEXT NULL"],
      ["review", "TEXT NULL"],
      ["rate_version", STR(40)],
      ["created_at", `${TS} NOT NULL`],
      ["expires_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `quotes_ref` (`ref`)"],
  },
  shipments: {
    cols: [
      ["id", ID],
      ["ref", "VARCHAR(32) NOT NULL"],
      ["user_id", "VARCHAR(64) NOT NULL"],
      ["quote_id", "VARCHAR(64) NOT NULL"],
      ["service", "VARCHAR(16) NOT NULL"],
      ["method", "VARCHAR(16) NOT NULL"],
      ["vehicle", "LONGTEXT NOT NULL"],
      ["consignee_name", "VARCHAR(190) NOT NULL"],
      ["phone", STR(40)],
      ["pickup_zip", STR(10)],
      ["delivery_address", STR(255)],
      ["current_stage", "INT NOT NULL DEFAULT 1"],
      ["status", STR(16, "active")],
      ["terminal", "VARCHAR(80) NULL"],
      ["vessel", "VARCHAR(120) NULL"],
      ["shipping_line", "VARCHAR(120) NULL"],
      ["bl_number", "VARCHAR(80) NULL"],
      ["eta", TSN],
      ["arrived_at", TSN],
      ["firm_lines", "LONGTEXT NULL"],
      ["firm_total_ngn", `${MONEY} NULL`],
      ["firm_status", STR(20, "none")],
      ["firm_note", "TEXT NULL"],
      ["firm_sent_at", TSN],
      ["firm_decided_at", TSN],
      ["port_alert_day", "INT NOT NULL DEFAULT 0"],
      ["review_status", STR(16, "none")],
      ["review_reasons", "TEXT NULL"],
      ["review_note", "TEXT NULL"],
      ["assigned_to", REF],
      ["escalation_owner", REF],
      ["agreement_version", STR(32)],
      ["agreed_at", TSN],
      ["free_days_terminal", "INT NULL"],
      ["free_days_line", "INT NULL"],
      ["container_returned_at", TSN],
      ["delay_reason", "TEXT NULL"],
      ["delay_party", "VARCHAR(80) NULL"],
      ["revised_eta", TSN],
      ["last_doc_reminder_at", TSN],
      ["created_at", `${TS} NOT NULL`],
      ["updated_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `shipments_ref` (`ref`)", "KEY `shipments_user` (`user_id`)", "KEY `shipments_quote` (`quote_id`)"],
  },
  stage_events: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["stage", "INT NOT NULL"],
      ["kind", "VARCHAR(16) NOT NULL"],
      ["note", "TEXT NOT NULL"],
      ["proof_path", "VARCHAR(255) NULL"],
      ["proof_name", "VARCHAR(255) NULL"],
      ["created_by", REF],
      ["actor_name", STR(190)],
      ["corrects_event_id", REF],
      ["reason", "TEXT NULL"],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `stage_events_ship` (`shipment_id`)"],
  },
  messages: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["stage", "INT NULL"],
      ["author_id", REF],
      ["author_role", "VARCHAR(16) NOT NULL"],
      ["author_name", "VARCHAR(190) NOT NULL"],
      ["body", "TEXT NOT NULL"],
      ["internal", BOOL0],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `messages_ship` (`shipment_id`)"],
  },
  payments: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["pay_stage", "INT NOT NULL"],
      ["kind", STR(16, "stage")],
      ["label", "VARCHAR(255) NOT NULL"],
      ["amount_ngn", `${MONEY} NOT NULL`],
      ["status", STR(20, "due")],
      ["reference", STR(64)],
      ["due_at", `${TS} NOT NULL`],
      ["paid_at", TSN],
      ["method", "VARCHAR(16) NULL"],
      ["reason", "TEXT NULL"],
      ["evidence_path", "VARCHAR(255) NULL"],
      ["contractual", BOOL0],
      ["bank_reference", "VARCHAR(120) NULL"],
      ["created_by", REF],
      ["approved_by", REF],
      ["client_decided_at", TSN],
      ["last_reminder_at", TSN],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `payments_ship` (`shipment_id`)", "KEY `payments_ref` (`reference`)"],
  },
  cost_actuals: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["line_key", "VARCHAR(40) NOT NULL"],
      ["amount_ngn", `${MONEY} NOT NULL`],
      ["receipt_path", "VARCHAR(255) NULL"],
      ["supplier", STR(120)],
      ["status", STR(20, "approved")],
      ["supplier_paid_at", TSN],
      ["supplier_paid_ref", "VARCHAR(120) NULL"],
      ["created_by", REF],
      ["approved_by", REF],
      ["updated_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `cost_actuals_line` (`shipment_id`, `line_key`)"],
  },
  documents: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["kind", "VARCHAR(32) NOT NULL"],
      ["name", "VARCHAR(255) NOT NULL"],
      ["path", "VARCHAR(255) NOT NULL"],
      ["uploaded_by", REF],
      ["encrypted", BOOL0],
      ["purged_at", TSN],
      ["created_at", `${TS} NOT NULL`],
      ["review_status", STR(16, "pending")],
      ["review_reason", "VARCHAR(500) NULL"],
      ["reviewed_by", REF],
      ["reviewed_at", TSN],
    ],
    keys: ["KEY `documents_ship` (`shipment_id`)"],
  },
  notifications: {
    cols: [
      ["id", ID],
      ["user_id", REF],
      ["channel", "VARCHAR(16) NOT NULL"],
      ["to", "VARCHAR(190) NOT NULL"],
      ["body", "TEXT NOT NULL"],
      ["status", "VARCHAR(16) NOT NULL"],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `notifications_created` (`created_at`)"],
  },
  rate_settings: {
    pk: "key",
    cols: [
      ["key", "VARCHAR(64) NOT NULL"],
      ["label", "VARCHAR(190) NOT NULL"],
      ["value", "DECIMAL(18,4) NOT NULL"],
      ["unit", STR(40)],
      ["verify", BOOL0],
      ["sort", "INT NOT NULL DEFAULT 0"],
      ["source", STR(255)],
      ["effective_date", "VARCHAR(10) NULL"],
      ["evidence_path", "VARCHAR(255) NULL"],
      ["verified_by", REF],
      ["verified_at", TSN],
    ],
  },
  freight_lanes: {
    cols: [["id", ID], ["us_port", "VARCHAR(80) NOT NULL"], ["method", "VARCHAR(16) NOT NULL"], ["size_class", "VARCHAR(16) NOT NULL"], ["usd", "DECIMAL(12,2) NOT NULL"], ...SUPPLIER_COLS],
  },
  towing_zones: {
    cols: [["id", ID], ["label", "VARCHAR(190) NOT NULL"], ["zip_from", "INT NOT NULL"], ["zip_to", "INT NOT NULL"], ["us_port", "VARCHAR(80) NOT NULL"], ["usd", "DECIMAL(12,2) NOT NULL"], ...SUPPLIER_COLS],
  },
  delivery_zones: {
    cols: [["id", ID], ["name", "VARCHAR(190) NOT NULL"], ["ngn", `${MONEY} NOT NULL`], ["sort", "INT NOT NULL DEFAULT 0"], ...SUPPLIER_COLS],
  },
  reference_values: {
    cols: [["id", ID], ["make", "VARCHAR(80) NOT NULL"], ["model", "VARCHAR(80) NOT NULL"], ["year_from", "INT NOT NULL"], ["year_to", "INT NOT NULL"], ["usd", "DECIMAL(12,2) NOT NULL"]],
  },
  fx_rates: {
    cols: [
      ["id", ID],
      ["kind", "VARCHAR(16) NOT NULL"],
      ["rate", "DECIMAL(14,4) NOT NULL"],
      ["source", STR(255)],
      ["effective_date", "VARCHAR(10) NOT NULL"],
      ["expires_at", "VARCHAR(10) NULL"],
      ["status", STR(20, "pending_approval")],
      ["created_by", REF],
      ["approved_by", REF],
      ["approved_at", TSN],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `fx_kind` (`kind`, `status`)"],
  },
  audit_log: {
    cols: [
      ["id", ID],
      ["actor_id", REF],
      ["actor_name", STR(190)],
      ["actor_role", STR(16)],
      ["action", "VARCHAR(64) NOT NULL"],
      ["entity", "VARCHAR(40) NOT NULL"],
      ["entity_id", STR(64)],
      ["shipment_id", REF],
      ["before", "LONGTEXT NULL"],
      ["after", "LONGTEXT NULL"],
      ["reason", "TEXT NULL"],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `audit_created` (`created_at`)", "KEY `audit_ship` (`shipment_id`)"],
  },
  approvals: {
    cols: [
      ["id", ID],
      ["kind", "VARCHAR(24) NOT NULL"],
      ["status", STR(16, "pending")],
      ["summary", "VARCHAR(255) NOT NULL"],
      ["payload", "LONGTEXT NOT NULL"],
      ["shipment_id", REF],
      ["amount_ngn", `${MONEY} NULL`],
      ["reason", "TEXT NOT NULL"],
      ["evidence_path", "VARCHAR(255) NULL"],
      ["requested_by", "VARCHAR(64) NOT NULL"],
      ["requested_name", STR(190)],
      ["decided_by", REF],
      ["decided_name", "VARCHAR(190) NULL"],
      ["decision_note", "TEXT NULL"],
      ["decided_at", TSN],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `approvals_status` (`status`)"],
  },
  refunds: {
    cols: [
      ["id", ID],
      ["shipment_id", "VARCHAR(64) NOT NULL"],
      ["amount_ngn", `${MONEY} NOT NULL`],
      ["reason", "TEXT NOT NULL"],
      ["status", STR(20, "pending_approval")],
      ["reference", "VARCHAR(120) NULL"],
      ["requested_by", "VARCHAR(64) NOT NULL"],
      ["approved_by", REF],
      ["paid_at", TSN],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `refunds_ship` (`shipment_id`)"],
  },
  payment_events: {
    cols: [
      ["id", ID],
      ["provider", STR(16)],
      ["event", STR(64)],
      ["reference", STR(64)],
      ["amount_kobo", "BIGINT NOT NULL DEFAULT 0"],
      ["currency", STR(8)],
      ["result", STR(255)],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `payment_events_ref` (`reference`)"],
  },
  app_config: {
    pk: "key",
    cols: [
      ["key", "VARCHAR(64) NOT NULL"],
      ["value", "LONGTEXT NOT NULL"],
      ["updated_by", REF],
      ["updated_at", `${TS} NOT NULL`],
    ],
  },
  expenses: {
    cols: [
      ["id", ID],
      ["kind", STR(10, "expense")],
      ["spent_on", "VARCHAR(10) NOT NULL"],
      ["category", STR(60)],
      ["description", STR(255)],
      ["amount_ngn", `${MONEY} NOT NULL`],
      ["reference", STR(120)],
      ["receipt_path", "VARCHAR(255) NULL"],
      ["status", STR(10, "active")],
      ["void_reason", "VARCHAR(500) NULL"],
      ["voided_by", REF],
      ["voided_at", TSN],
      ["created_by", REF],
      ["created_at", `${TS} NOT NULL`],
    ],
    keys: ["KEY `expenses_date` (`spent_on`)"],
  },
  cargo_enquiries: {
    cols: [
      ["id", ID],
      ["ref", "VARCHAR(32) NOT NULL"],
      ["user_id", REF],
      ["name", STR(190)],
      ["email", STR(190)],
      ["phone", STR(40)],
      ["service", STR(20, "clear_only")],
      ["container", STR(10, "20ft")],
      ["commodity", "TEXT NOT NULL"],
      ["hs_code", STR(20)],
      ["weight_kg", "DECIMAL(12,2) NOT NULL DEFAULT 0"],
      ["volume_cbm", "DECIMAL(12,2) NOT NULL DEFAULT 0"],
      ["value_usd", "DECIMAL(14,2) NOT NULL DEFAULT 0"],
      ["origin", STR(120)],
      ["permits", "TEXT NOT NULL"],
      ["notes", "TEXT NOT NULL"],
      ["status", STR(16, "new")],
      ["staff_note", "TEXT NOT NULL"],
      ["quoted_ngn", `${MONEY} NULL`],
      ["created_at", `${TS} NOT NULL`],
      ["updated_at", `${TS} NOT NULL`],
    ],
    keys: ["UNIQUE KEY `cargo_ref` (`ref`)"],
  },
};

const q = (s: string) => "`" + s + "`";
export function createSql(table: string) {
  const d = TABLE_DEFS[table];
  const pk = d.pk ?? "id";
  const parts = d.cols.map(([c, t]) => `  ${q(c)} ${t}${c === pk ? " PRIMARY KEY" : ""}`).concat((d.keys ?? []).map((k) => `  ${k}`));
  return `CREATE TABLE IF NOT EXISTS ${q(table)} (\n${parts.join(",\n")}\n) ${T}`;
}
export const SCHEMA: string[] = Object.keys(TABLE_DEFS).map(createSql);

/** Columns stored as JSON text. */
export const JSON_COLS: Record<string, string[]> = {
  quotes: ["input", "lines", "fx_snapshot", "warnings", "review"],
  shipments: ["vehicle", "firm_lines", "review_reasons"],
  audit_log: ["before", "after"],
  approvals: ["payload"],
  app_config: ["value"],
};
/** Columns stored as 0/1. */
export const BOOL_COLS: Record<string, string[]> = Object.fromEntries(
  Object.entries(TABLE_DEFS).map(([t, d]) => [t, d.cols.filter(([, ty]) => ty.startsWith("TINYINT(1)")).map(([c]) => c)]),
);
/** Primary key column for each table (all "id" except rate_settings and app_config). */
export const PK: Record<string, string> = { rate_settings: "key", app_config: "key" };

/**
 * Values for columns added after v1, so rows from an older file-mode store (or a
 * NULL in MySQL) read the same as new rows.
 */
const SUPPLIER_DEFAULTS = { supplier: "", currency: "USD", exclusions: "", verified_at: null };
export const DEFAULTS: Record<string, Record<string, unknown>> = {
  profiles: { account_type: "individual", whatsapp_opt_in: false, active: true, email_verified_at: null },
  credentials: { mfa_secret: null, mfa_enabled: false, disabled: false },
  sessions: { mfa_ok: false },
  quotes: { fx_snapshot: null, indicative: false, warnings: null, review: null, rate_version: "" },
  shipments: {
    shipping_line: null,
    bl_number: null,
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
  },
  stage_events: { actor_name: "", corrects_event_id: null, reason: null },
  messages: { internal: false },
  payments: { kind: "stage", reason: null, evidence_path: null, contractual: false, bank_reference: null, created_by: null, approved_by: null, client_decided_at: null },
  cost_actuals: { supplier: "", status: "approved", supplier_paid_at: null, supplier_paid_ref: null, created_by: null, approved_by: null },
  documents: { encrypted: false, purged_at: null, review_status: "pending", review_reason: null, reviewed_by: null, reviewed_at: null },
  rate_settings: { source: "", effective_date: null, evidence_path: null, verified_by: null, verified_at: null },
  freight_lanes: { ...SUPPLIER_DEFAULTS, valid_until: null },
  towing_zones: { ...SUPPLIER_DEFAULTS, valid_until: null },
  delivery_zones: { ...SUPPLIER_DEFAULTS, currency: "NGN", valid_until: null },
  expenses: { kind: "expense", reference: "", receipt_path: null, status: "active", void_reason: null, voided_by: null, voided_at: null },
};
