/** Staff roles from the pre-launch report (section 05). "admin" is the old single staff role, read as owner. */
export type StaffRole = "owner" | "finance" | "operations" | "agent" | "support";
/** Roles the owner adds in Staff > Roles have keys starting "r_". */
export type Role = "customer" | StaffRole | "admin" | `r_${string}`;
export type AccountType = "individual" | "dealer" | "commercial";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  account_type: AccountType;
  whatsapp_opt_in: boolean;
  /** Staff access can be switched off without deleting history. */
  active: boolean;
  email_verified_at: string | null;
  created_at: string;
};

export type Service = "full" | "ship_only" | "ship_support" | "clear_only" | "clear_deliver";
export type Method = "roro" | "container";
export type SizeClass = "sedan" | "suv" | "pickup";
export type Condition = "runs" | "non_running" | "accident" | "unknown";
export type TitleStatus = "clean" | "salvage" | "rebuilt" | "pending";

export type QuoteInput = {
  vin: string;
  make: string;
  model: string;
  /** Model year, as on the title. */
  year: number;
  /** Date of manufacture (from the door-jamb label). The age limit counts from this, not the model year. */
  manufacture_year: number;
  manufacture_month: number;
  engine_cc: number;
  fuel: "petrol" | "diesel" | "hybrid" | "electric";
  size_class: SizeClass;
  left_hand_drive: boolean;
  condition: Condition;
  title_status: TitleStatus;
  /** Kept for older saved quotes: derived from condition / title_status. */
  clean_title: boolean;
  runs: boolean;
  price_paid_usd: number;
  pickup_zip: string;
  service: Service;
  method: Method;
  delivery_zone_id: string;
  delivery_address: string;
  /* Clearing-only services: the car is already shipped. */
  arrival_status: "at_sea" | "arrived" | "";
  arrival_date: string;
  bl_number: string;
  shipping_line: string;
  terminal: string;
  freight_paid_usd: number;
  insurance_paid_usd: number;
};

/** Which of the four payment stages a quote line is billed in. */
export type PayStage = 1 | 2 | 3 | 4;

export type QuoteLine = {
  key: string;
  label: string;
  group: "shipping" | "clearing" | "delivery" | "fee";
  ngn: number;
  /** The US$ amount, for lines priced in dollars. */
  usd?: number;
  /** For lines priced in another currency: its code (e.g. "EUR") and amount in it. */
  cur?: string;
  amt?: number;
  pay: PayStage | "1+4";
  /** held = price held until expiry; estimate = set later by Customs / real bill; fixed = our fee */
  basis: "held" | "estimate" | "fixed";
  /** Who the money is for: a third party (duty, freight, terminal) or Clear Now Now's own fee. */
  payee?: "third_party" | "company";
  detail?: string;
  /** Our fee only: the part billed with payment 1 (the rest with payment 4). Set from the owner's split when the quote is made. */
  upfront?: number;
};

export type FxSnapshot = { customs: number; customer: number; supplier: number };

export type QuoteResult =
  | { ok: false; reasons: string[] }
  | {
      ok: true;
      lines: QuoteLine[];
      total_ngn: number;
      low_ngn: number;
      high_ngn: number;
      /** The customer quote rate used for US$ lines. Duty uses fx.customs. */
      fx_rate: number;
      fx: FxSnapshot;
      customs_value_usd: number;
      cif_usd: number;
      us_port: string;
      valid_days: number;
      /** True when a rate it needs is expired or not yet verified: shown as an indicative estimate, not a firm price. */
      indicative: boolean;
      warnings: string[];
      /** Reasons the file needs a manual review by the licensed agent before commitment. */
      review: string[];
      rate_version: string;
    };

export type Quote = {
  id: string;
  ref: string;
  user_id: string | null;
  input: QuoteInput;
  lines: QuoteLine[];
  total_ngn: number;
  low_ngn: number;
  high_ngn: number;
  fx_rate: number;
  fx_snapshot: FxSnapshot | null;
  us_port: string;
  indicative: boolean;
  warnings: string[] | null;
  review: string[] | null;
  rate_version: string;
  created_at: string;
  expires_at: string;
};

export type ShipmentStatus = "active" | "issue" | "completed" | "cancelled";
export type ReviewStatus = "none" | "pending" | "cleared" | "rejected";

export type Shipment = {
  id: string;
  ref: string;
  user_id: string;
  quote_id: string;
  service: Service;
  method: Method;
  vehicle: { vin: string; year: number; make: string; model: string; engine_cc: number; manufacture_year?: number };
  consignee_name: string;
  phone: string;
  pickup_zip: string;
  delivery_address: string;
  current_stage: number;
  status: ShipmentStatus;
  terminal: string | null;
  vessel: string | null;
  shipping_line: string | null;
  bl_number: string | null;
  eta: string | null;
  arrived_at: string | null;
  /** Stage 3 firm quote: the re-priced lines after documents are checked. */
  firm_lines: QuoteLine[] | null;
  firm_total_ngn: number | null;
  firm_status: FirmStatus;
  firm_note: string | null;
  firm_sent_at: string | null;
  firm_decided_at: string | null;
  /** Highest free-days warning already sent (days before free time ends; 0 = none). */
  port_alert_day: number;
  /** Manual review by the licensed agent (unknown vehicle, salvage title, unclear class...). */
  review_status: ReviewStatus;
  review_reasons: string[] | null;
  review_note: string | null;
  /** Staff member responsible for the file, and who to escalate to. */
  assigned_to: string | null;
  escalation_owner: string | null;
  /** The agreement the client accepted at booking. */
  agreement_version: string;
  agreed_at: string | null;
  /** Port time: free days before terminal storage and shipping-line demurrage start, and container detention. */
  free_days_terminal: number | null;
  free_days_line: number | null;
  container_returned_at: string | null;
  /** Current delay, if any: why, who is responsible, revised ETA. */
  delay_reason: string | null;
  delay_party: string | null;
  revised_eta: string | null;
  last_doc_reminder_at: string | null;
  created_at: string;
  updated_at: string;
};

export type FirmStatus = "none" | "awaiting_client" | "accepted" | "declined";

export type StageEvent = {
  id: string;
  shipment_id: string;
  stage: number;
  /** correction = authorised fix of an earlier record (the old one stays); override = gate skipped with a reason; delay = delay notice. */
  kind: "completed" | "update" | "issue" | "correction" | "override" | "delay";
  note: string;
  proof_path: string | null;
  proof_name: string | null;
  created_by: string;
  actor_name: string;
  corrects_event_id: string | null;
  reason: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  shipment_id: string;
  stage: number | null;
  author_id: string;
  author_role: Role;
  author_name: string;
  body: string;
  /** Internal staff note: never shown to the client. */
  internal: boolean;
  created_at: string;
};

export type PaymentStatus = "pending_approval" | "awaiting_client" | "due" | "paid" | "void";

export type Payment = {
  id: string;
  shipment_id: string;
  pay_stage: PayStage;
  /** stage = one of the four scheduled bills; extra = extra bill; debit_note = Customs debit note */
  kind: "stage" | "extra" | "debit_note";
  label: string;
  amount_ngn: number;
  status: PaymentStatus;
  reference: string;
  due_at: string;
  paid_at: string | null;
  /** paystack, bank transfer (confirmed by finance with a second approver) or simulated (test sites only) */
  method: "paystack" | "transfer" | "simulated" | null;
  /** Extra bills: why, the official document behind it, and whether the agreement already allows it. */
  reason: string | null;
  evidence_path: string | null;
  contractual: boolean;
  bank_reference: string | null;
  created_by: string | null;
  approved_by: string | null;
  client_decided_at: string | null;
  last_reminder_at: string | null;
  created_at: string;
};

export type CostActual = {
  id: string;
  shipment_id: string;
  line_key: string;
  amount_ngn: number;
  receipt_path: string | null;
  supplier: string;
  /** Real costs are approved by a second person before they count. */
  status: "pending_approval" | "approved" | "rejected";
  /** Paid out to the supplier (a supplier payment, also maker-checker). */
  supplier_paid_at: string | null;
  supplier_paid_ref: string | null;
  created_by: string | null;
  approved_by: string | null;
  updated_at: string;
};

export type DocumentRow = {
  id: string;
  shipment_id: string;
  kind: string;
  name: string;
  path: string;
  uploaded_by: string;
  /** Encrypted at rest (AES-256-GCM). */
  encrypted: boolean;
  /** Set when the file was removed under the retention rule; the record stays. */
  purged_at: string | null;
  created_at: string;
  /** Staff check of this file: pending until our licensed agent marks it checked or rejected (with the reason). */
  review_status: "pending" | "checked" | "rejected";
  review_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
};

export type RateSetting = {
  key: string;
  label: string;
  value: number;
  unit: string;
  /** Needs the licensed agent / finance to confirm before a firm quote. */
  verify: boolean;
  sort: number;
  source: string;
  effective_date: string | null;
  evidence_path: string | null;
  verified_by: string | null;
  verified_at: string | null;
};

type SupplierRate = {
  supplier: string;
  currency: string;
  valid_until: string | null;
  exclusions: string;
  verified_at: string | null;
};

export type FreightLane = SupplierRate & {
  id: string;
  us_port: string;
  method: Method;
  size_class: SizeClass;
  usd: number;
};

export type TowingZone = SupplierRate & {
  id: string;
  label: string;
  zip_from: number; // first 3 digits, inclusive
  zip_to: number;
  us_port: string;
  usd: number;
};

export type DeliveryZone = SupplierRate & {
  id: string;
  name: string;
  ngn: number;
  sort: number;
};

export type ReferenceValue = {
  id: string;
  make: string;
  model: string;
  year_from: number;
  year_to: number;
  usd: number;
};

/** US$ rates: customs, supplier, customer. Other currencies have one customer rate each, e.g. "customer_EUR". */
export type UsdFxKind = "customs" | "supplier" | "customer";
export type FxKind = UsdFxKind | "customer_EUR" | "customer_GBP" | "customer_CNY" | "customer_AED";
/** One exchange rate entry. The current rate of a kind is the latest approved one. */
export type FxRate = {
  id: string;
  kind: FxKind;
  rate: number;
  source: string;
  effective_date: string;
  expires_at: string | null;
  status: "pending_approval" | "approved" | "rejected";
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string | null;
  channel: "sms" | "whatsapp" | "email";
  to: string;
  body: string;
  status: "sent" | "simulated" | "failed";
  created_at: string;
};

/** Append-only record of who did what. Nothing in the portal deletes from it. */
export type AuditEntry = {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity: string;
  entity_id: string;
  shipment_id: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  created_at: string;
};

export type ApprovalKind = "rate_change" | "manual_payment" | "refund" | "supplier_payment" | "extra_bill" | "actual_cost" | "fx_rate";
/** Maker-checker: one person asks, a different authorised person approves. */
export type Approval = {
  id: string;
  kind: ApprovalKind;
  status: "pending" | "approved" | "rejected";
  summary: string;
  payload: Record<string, unknown>;
  shipment_id: string | null;
  amount_ngn: number | null;
  reason: string;
  evidence_path: string | null;
  requested_by: string;
  requested_name: string;
  decided_by: string | null;
  decided_name: string | null;
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
};

export type Refund = {
  id: string;
  shipment_id: string;
  amount_ngn: number;
  reason: string;
  status: "pending_approval" | "approved" | "paid" | "rejected";
  reference: string | null;
  requested_by: string;
  approved_by: string | null;
  paid_at: string | null;
  created_at: string;
};

/** A running cost of the business (rent, salaries, data...) or other income, for the profit and loss report. Voided, never deleted. */
export type Expense = {
  id: string;
  kind: "expense" | "income";
  spent_on: string;
  category: string;
  description: string;
  amount_ngn: number;
  reference: string;
  receipt_path: string | null;
  status: "active" | "void";
  void_reason: string | null;
  voided_by: string | null;
  voided_at: string | null;
  created_by: string | null;
  created_at: string;
};

/** Every payment-provider event we receive, so duplicates are recognised and reconciliation has a trail. */
export type PaymentEvent = {
  id: string;
  provider: string;
  event: string;
  reference: string;
  amount_kobo: number;
  currency: string;
  result: string;
  created_at: string;
};

export type AppConfig = { key: string; value: unknown; updated_by: string | null; updated_at: string };

export type CargoEnquiry = {
  id: string;
  ref: string;
  user_id: string | null;
  name: string;
  email: string;
  phone: string;
  service: "clear_only" | "ship_and_clear";
  container: "20ft" | "40ft" | "shared";
  commodity: string;
  hs_code: string;
  weight_kg: number;
  volume_cbm: number;
  value_usd: number;
  origin: string;
  permits: string;
  notes: string;
  status: "new" | "reviewing" | "quoted" | "closed";
  staff_note: string;
  quoted_ngn: number | null;
  created_at: string;
  updated_at: string;
};

/** Sign-in data, kept apart from profiles so it never reaches a page. */
export type Credential = {
  id: string;
  email: string;
  hash: string;
  /** Authenticator-app secret for staff (encrypted). */
  mfa_secret: string | null;
  mfa_enabled: boolean;
  disabled: boolean;
  created_at: string;
};
export type Session = { id: string; user_id: string; mfa_ok: boolean; expires_at: string; created_at: string };
export type AuthToken = { id: string; user_id: string; kind: "reset" | "verify_email"; expires_at: string; created_at: string };

export type Tables = {
  credentials: Credential;
  sessions: Session;
  auth_tokens: AuthToken;
  profiles: Profile;
  quotes: Quote;
  shipments: Shipment;
  stage_events: StageEvent;
  messages: Message;
  payments: Payment;
  cost_actuals: CostActual;
  documents: DocumentRow;
  rate_settings: RateSetting;
  freight_lanes: FreightLane;
  towing_zones: TowingZone;
  delivery_zones: DeliveryZone;
  reference_values: ReferenceValue;
  notifications: Notification;
  fx_rates: FxRate;
  audit_log: AuditEntry;
  approvals: Approval;
  refunds: Refund;
  payment_events: PaymentEvent;
  app_config: AppConfig;
  cargo_enquiries: CargoEnquiry;
  expenses: Expense;
};
export type TableName = keyof Tables;
