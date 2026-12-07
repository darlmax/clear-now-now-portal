export type Role = "customer" | "admin";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  created_at: string;
};

export type Service = "full" | "ship_only" | "ship_support";
export type Method = "roro" | "container";
export type SizeClass = "sedan" | "suv" | "pickup";

export type QuoteInput = {
  vin: string;
  make: string;
  model: string;
  year: number;
  engine_cc: number;
  fuel: "petrol" | "diesel" | "hybrid" | "electric";
  size_class: SizeClass;
  left_hand_drive: boolean;
  clean_title: boolean;
  runs: boolean;
  price_paid_usd: number;
  pickup_zip: string;
  service: Service;
  method: Method;
  delivery_zone_id: string;
  delivery_address: string;
};

/** Which of the four payment stages a quote line is billed in. */
export type PayStage = 1 | 2 | 3 | 4;

export type QuoteLine = {
  key: string;
  label: string;
  group: "shipping" | "clearing" | "delivery" | "fee";
  ngn: number;
  usd?: number;
  pay: PayStage | "1+4";
  /** held = price held until expiry; estimate = set later by Customs / real bill; fixed = our fee */
  basis: "held" | "estimate" | "fixed";
  detail?: string;
};

export type QuoteResult =
  | { ok: false; reasons: string[] }
  | {
      ok: true;
      lines: QuoteLine[];
      total_ngn: number;
      low_ngn: number;
      high_ngn: number;
      fx_rate: number;
      customs_value_usd: number;
      cif_usd: number;
      us_port: string;
      valid_days: number;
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
  us_port: string;
  created_at: string;
  expires_at: string;
};

export type ShipmentStatus = "active" | "issue" | "completed" | "cancelled";

export type Shipment = {
  id: string;
  ref: string;
  user_id: string;
  quote_id: string;
  service: Service;
  method: Method;
  vehicle: { vin: string; year: number; make: string; model: string; engine_cc: number };
  consignee_name: string;
  phone: string;
  pickup_zip: string;
  delivery_address: string;
  current_stage: number;
  status: ShipmentStatus;
  terminal: string | null;
  vessel: string | null;
  eta: string | null;
  arrived_at: string | null;
  /** Stage 3 firm quote: the re-priced lines after documents are checked. */
  firm_lines: QuoteLine[] | null;
  firm_total_ngn: number | null;
  firm_status: FirmStatus;
  firm_note: string | null;
  firm_sent_at: string | null;
  firm_decided_at: string | null;
  /** Highest port-clock warning already sent (0, 20, 25 or 30 days). */
  port_alert_day: number;
  created_at: string;
  updated_at: string;
};

export type FirmStatus = "none" | "awaiting_client" | "accepted" | "declined";

export type StageEvent = {
  id: string;
  shipment_id: string;
  stage: number;
  kind: "completed" | "update" | "issue";
  note: string;
  proof_path: string | null;
  proof_name: string | null;
  created_by: string;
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
  created_at: string;
};

export type Payment = {
  id: string;
  shipment_id: string;
  pay_stage: PayStage;
  label: string;
  amount_ngn: number;
  status: "due" | "paid";
  reference: string;
  due_at: string;
  paid_at: string | null;
  /** paystack, bank transfer (marked by staff) or simulated when no Paystack key is set */
  method: "paystack" | "transfer" | "simulated" | null;
  last_reminder_at: string | null;
  created_at: string;
};

export type CostActual = {
  id: string;
  shipment_id: string;
  line_key: string;
  amount_ngn: number;
  receipt_path: string | null;
  updated_at: string;
};

export type DocumentRow = {
  id: string;
  shipment_id: string;
  kind: string;
  name: string;
  path: string;
  uploaded_by: string;
  created_at: string;
};

export type RateSetting = {
  key: string;
  label: string;
  value: number;
  unit: string;
  verify: boolean;
  sort: number;
};

export type FreightLane = {
  id: string;
  us_port: string;
  method: Method;
  size_class: SizeClass;
  usd: number;
  valid_until: string | null;
};

export type TowingZone = {
  id: string;
  label: string;
  zip_from: number; // first 3 digits, inclusive
  zip_to: number;
  us_port: string;
  usd: number;
};

export type DeliveryZone = {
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

export type Notification = {
  id: string;
  user_id: string | null;
  channel: "sms" | "whatsapp" | "email";
  to: string;
  body: string;
  status: "sent" | "simulated" | "failed";
  created_at: string;
};

/** Sign-in data, kept apart from profiles so it never reaches a page. */
export type Credential = { id: string; email: string; hash: string; created_at: string };
export type Session = { id: string; user_id: string; expires_at: string; created_at: string };
export type AuthToken = { id: string; user_id: string; kind: "reset"; expires_at: string; created_at: string };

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
};
export type TableName = keyof Tables;
