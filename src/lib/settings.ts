import "server-only";
import { suggestedList } from "./expense-categories";
import { setRoleOverrides, type RoleOverrides } from "./roles";
import { cache } from "react";
import { db, nowIso } from "./db";
import { setContentOverrides, type ContentOverrides } from "./content";
import { HOMEPAGE_DEFAULT, MESSAGES_DEFAULT, PAGES_DEFAULT, QUOTE_DEFAULT, type HomepageText, type MessagesText, type PagesText, type QuoteText } from "./content-defaults";
import type { GateConfig } from "./stages";
import { GOVERNANCE_DEFAULT, type Governance } from "./governance-defaults";
import type { Service } from "./types";

/**
 * Business content the owner edits in Admin > Settings, with no developer needed.
 * Every starting value below is a PLACEHOLDER marked "[to confirm]" until the founder,
 * licensed agent or lawyer supplies the real text.
 */
export const TBC = "[to confirm]";

export type CompanyInfo = {
  legal_name: string;
  cac_number: string;
  address: string;
  phone: string;
  email: string;
  agent_name: string;
  agent_licence: string;
  insurance_summary: string;
  /** WhatsApp number clients can chat with, digits with country code, e.g. 2348031234567. Empty hides the button. */
  whatsapp: string;
};
export type InsuranceInfo = { insurer: string; insured_value: string; covers: string; exclusions: string; claims: string };
export type ServiceBoundary = { included: string[]; excluded: string[] };
export type PortTimes = {
  /** Free days before terminal storage starts, per terminal. */
  terminals: Record<string, number>;
  /** Free days before shipping-line demurrage starts. */
  line_free_days: number;
  /** Days to return an empty container before detention. */
  detention_free_days: number;
  /** Customs overtime-cargo period: the agent must confirm before it is shown as a rule. */
  overtime_days: number;
  confirmed: boolean;
};
export type Sailing = { port: string; next_sailing: string; note: string };
export type Policies = {
  refund: string;
  cancellation: string;
  savings: string;
  extra_charges: string;
  fx_after_hold: string;
  complaints: string;
  retention_days: number;
};

export type ConfigShape = {
  company: CompanyInfo;
  insurance: InsuranceInfo;
  services: Record<Service, ServiceBoundary>;
  port_times: PortTimes;
  sailings: Sailing[];
  consolidation_note: string;
  policies: Policies;
  stage_gates: GateConfig;
  stage_layout: number;
  launch_signoff: Record<string, { name: string; at: string } | null>;
  /** Real client reviews only, added after the pilot with the client's permission. Hidden while empty. */
  testimonials: Testimonial[];
  /** Owner's wording for services, stages, payments and documents (Staff > Wording). */
  content: ContentOverrides;
  /** Staff > Roles: permissions per role and added roles. */
  roles: RoleOverrides;
  homepage: HomepageText;
  quote_text: QuoteText;
  pages: PagesText;
  messages: MessagesText;
  /** Finance > Profit & loss: what is set aside for tax, what stays in the business, and each partner's share of the rest. */
  profit_share: ProfitShare;
  /** Founders' rules: spending limits, finance officer, emergency rule, bank accounts. Changed only with both founders. */
  governance: Governance;
  /** How our fee becomes earned revenue (the accountant decides): "cash" when paid, or "delivery" when the file is delivered. */
  revenue_rule: { basis: "cash" | "delivery"; confirmed_by_accountant: boolean; note: string };
};
export type Partner = { name: string; pct: number; note: string };
export type ProfitShareVersion = { effective_from: string; tax_pct: number; retain_pct: number; partners: Partner[] };
export type ProfitShare = { tax_pct: number; retain_pct: number; partners: Partner[]; categories: string[]; history?: ProfitShareVersion[] };
/** The split that applied in a given month (YYYY-MM): changes have effective dates and never rewrite earlier months. */
export function shareFor(ps: ProfitShare, month: string): ProfitShareVersion {
  const h = (ps.history ?? []).filter((v) => v.effective_from <= month).sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1));
  return h.pop() ?? { effective_from: "2000-01", tax_pct: ps.tax_pct, retain_pct: ps.retain_pct, partners: ps.partners };
}
export const EXPENSE_CATEGORIES = suggestedList();
export type Testimonial = { name: string; detail: string; quote: string };

const THIRD = "Third-party costs (duty, freight, terminal, shipping line) are passed through at cost with receipts; they are not our fee.";

export const CONFIG_DEFAULTS: ConfigShape = {
  company: {
    legal_name: `Clear Now Now ${TBC}`,
    cac_number: TBC,
    address: TBC,
    phone: TBC,
    email: TBC,
    agent_name: TBC,
    agent_licence: TBC,
    insurance_summary: TBC,
    whatsapp: "",
  },
  insurance: {
    insurer: TBC,
    insured_value: "Price paid plus ocean freight (CIF) [to confirm with insurer]",
    covers: `Total loss and damage at sea from loading to discharge ${TBC}`,
    exclusions: `Pre-existing damage, mechanical faults, personal items left in the car ${TBC}`,
    claims: `Report within 3 days of delivery with photos; we file with the insurer for you ${TBC}`,
  },
  services: {
    full: {
      included: ["US towing to port", "US export filing", "Ocean freight and marine insurance", "Form M help, PAAR, duty payment to Customs", "Licensed agent, examination, release", "Door delivery in Lagos and Ogun"],
      excluded: ["Customs debit notes (billed with the official notice)", "Storage or demurrage caused by late payment or missing documents", "Plate registration", THIRD],
    },
    ship_only: {
      included: ["US towing to port", "US export filing", "Ocean freight and marine insurance", "Original documents handed over in Lagos"],
      excluded: ["Form M, PAAR, duty and clearing (your own licensed agent)", "Port, terminal and shipping-line charges in Lagos", "Delivery", THIRD],
    },
    ship_support: {
      included: ["Everything in Ship only", "Help registering Form M with your bank", "Referral to a licensed agent"],
      excluded: ["Duty, PAAR and clearing (your licensed agent)", "Port and terminal charges", "Delivery", THIRD],
    },
    clear_only: {
      included: ["Document and bill of lading check by our licensed agent", "PAAR and duty payment to Customs", "Examination and Customs release", "Terminal and shipping-line release", "Release to you at the port"],
      excluded: ["Ocean freight and insurance (already paid by you)", "Penalties for a Form M registered after shipping", "Storage or demurrage before you booked us, or caused by late payment", "Delivery", THIRD],
    },
    clear_deliver: {
      included: ["Everything in Clearing only", "Door delivery in Lagos and Ogun"],
      excluded: ["Ocean freight and insurance (already paid by you)", "Penalties for a Form M registered after shipping", "Storage or demurrage before you booked us, or caused by late payment", THIRD],
    },
  },
  port_times: {
    terminals: { PTML: 3, "Tin Can": 3, Apapa: 3, "Lekki Deep Sea Port": 3 },
    line_free_days: 7,
    detention_free_days: 7,
    overtime_days: 30,
    confirmed: false,
  },
  sailings: [
    { port: "Houston, TX", next_sailing: "", note: "" },
    { port: "Baltimore, MD", next_sailing: "", note: "" },
    { port: "Newark, NJ", next_sailing: "", note: "" },
    { port: "Savannah, GA", next_sailing: "", note: "" },
    { port: "Jacksonville, FL", next_sailing: "", note: "" },
  ],
  consolidation_note:
    "Container cars share a box with other cars. Your car waits at the US port until the container is full, which can add one to three weeks before sailing. RoRo usually sails sooner.",
  policies: {
    refund: `${TBC} Draft: money collected for third-party costs that is not spent is refunded within 10 working days of final settlement. Our fee is refundable only before the car is collected.`,
    cancellation: `${TBC} Draft: you can cancel free of charge before Payment 1. After that, costs already incurred with suppliers are deducted.`,
    savings: `${TBC} Draft: if a real third-party cost is lower than quoted, the difference is refunded or credited on your final statement. Contingency is never kept as profit.`,
    extra_charges: `${TBC} Draft: we only bill outside the agreed schedule for Customs debit notes, storage caused by late payment, or charges you approve in the portal first.`,
    fx_after_hold: `${TBC} Draft: your naira price is held for the days shown on the quote. After that, US-dollar lines are re-priced at the day's customer rate; Customs duty always follows the rate on your PAAR.`,
    complaints: `${TBC} Draft: message us in the portal or by WhatsApp. We reply within one working day; unresolved complaints go to a director within five working days.`,
    retention_days: 365,
  },
  stage_gates: {},
  stage_layout: 0,
  launch_signoff: { founder: null, agent: null, finance: null, developer: null },
  testimonials: [],
  content: {},
  roles: {},
  homepage: HOMEPAGE_DEFAULT,
  quote_text: QUOTE_DEFAULT,
  pages: PAGES_DEFAULT,
  messages: MESSAGES_DEFAULT,
  profit_share: {
    tax_pct: 0,
    retain_pct: 40,
    partners: [
      { name: "Partner 1 [to confirm]", pct: 50, note: "" },
      { name: "Partner 2 [to confirm]", pct: 50, note: "" },
    ],
    categories: EXPENSE_CATEGORIES,
  },
  governance: GOVERNANCE_DEFAULT,
  revenue_rule: { basis: "delivery", confirmed_by_accountant: false, note: "" },
};

export const getConfig = cache(async <K extends keyof ConfigShape>(key: K): Promise<ConfigShape[K]> => {
  const row = await db.get("app_config", { key });
  const d = CONFIG_DEFAULTS[key];
  if (!row) return d;
  const v = row.value as ConfigShape[K];
  if (d && typeof d === "object" && !Array.isArray(d) && v && typeof v === "object") return { ...d, ...v };
  return v ?? d;
});

export async function setConfig<K extends keyof ConfigShape>(key: K, value: ConfigShape[K], by: string | null) {
  const row = await db.get("app_config", { key });
  if (row) await db.update("app_config", { key }, { value, updated_by: by, updated_at: nowIso() });
  else await db.insert("app_config", { key, value, updated_by: by, updated_at: nowIso() });
}

/** Rate setting value by key (numbers in Admin > Rates). */
/** Loads the owner's wording for stages, payments, documents and services for this request. */
export const syncContent = cache(async () => {
  try {
    const [c, r] = await Promise.all([getConfig("content"), getConfig("roles")]);
    setContentOverrides(c);
    setRoleOverrides(r);
  } catch {
    // keep defaults if the database isn't ready
  }
});

/** Contact details for clients: Settings first, environment variables as the fallback. */
export async function supportContact() {
  const c = await getConfig("company");
  const { SUPPORT_WHATSAPP, SUPPORT_PHONE, SUPPORT_EMAIL } = await import("./config");
  const real = (v: string) => (v && !v.includes(TBC) ? v : "");
  return { whatsapp: c.whatsapp.replace(/\D/g, "") || SUPPORT_WHATSAPP, phone: real(c.phone) || SUPPORT_PHONE, email: real(c.email) || SUPPORT_EMAIL };
}

export async function setting(key: string, fallback: number) {
  const r = await db.get("rate_settings", { key });
  return r ? Number(r.value) : fallback;
}
