import { contentOverrides, pickSet, setContentOverrides } from "./content";
import type { PayStage, Service } from "./types";

/**
 * Stage catalogue. Order and wording follow the pre-launch report: Form M is registered
 * BEFORE the car is shipped; PAAR comes after sailing; Customs examination is its own
 * stage and a debit note is handled separately as a bill. The licensed agent must confirm
 * the sequence and wording before launch (see OPEN-QUESTIONS.md).
 */
export type StageKey =
  | "booked"
  | "docs_checked"
  | "firm_quote"
  | "form_m"
  | "us_pickup"
  | "export_filed"
  | "sailed"
  | "paar"
  | "duty_paid"
  | "arrived"
  | "examination"
  | "customs_release"
  | "terminal_release"
  | "gate_out"
  | "delivered"
  | "docs_handover"
  | "released_port"
  | "empty_returned";

/** Who has to act for a stage to complete. Shown on the client's "What happens next" card. */
export type Party = "Clear Now Now" | "You" | "Nigeria Customs" | "Your bank" | "Shipping line" | "Terminal" | "Our US partner" | "Our origin partner" | "Licensed agent";

export type StageDef = {
  no: number;
  key: StageKey;
  title: string;
  proof: string;
  /** Who acts. */
  party: Party;
  /** Typical days this stage takes once the previous one is done (for the estimated date; a target, not a promise). */
  days: number;
  /** Completing this stage raises this bill. */
  pay?: PayStage;
  /** Shown to the client under the stage. */
  hint?: string;
};

type Base = Omit<StageDef, "no">;
const S: Record<StageKey, Base> = {
  booked: { key: "booked", title: "Booked from instant quote", proof: "Saved quote, signed agreement, document checklist", party: "You", days: 0 },
  docs_checked: { key: "docs_checked", title: "Documents and car checked", proof: "Pass, or list of fixes", party: "Licensed agent", days: 2, hint: "Upload the documents on the checklist so we can start." },
  firm_quote: { key: "firm_quote", title: "Firm quote accepted", proof: "Quote confirmed or re-issued", party: "You", days: 1, pay: 1 },
  form_m: { key: "form_m", title: "Form M registered with your bank", proof: "Form M number and bank approval", party: "Your bank", days: 5, hint: "Form M must be in place before the car is shipped." },
  us_pickup: { key: "us_pickup", title: "Car collected in the US", proof: "Pickup photos, condition report", party: "Our US partner", days: 5 },
  export_filed: { key: "export_filed", title: "Export papers filed", proof: "ITN, booking confirmation", party: "Our US partner", days: 5 },
  sailed: { key: "sailed", title: "Loaded and sailed", proof: "Vessel, bill of lading, ETA", party: "Shipping line", days: 7 },
  paar: { key: "paar", title: "PAAR issued, duty assessed", proof: "PAAR copy, duty vs quote", party: "Nigeria Customs", days: 21, pay: 2 },
  duty_paid: { key: "duty_paid", title: "Duty paid to Customs", proof: "Official duty receipt", party: "Clear Now Now", days: 2 },
  arrived: { key: "arrived", title: "Arrived in Lagos", proof: "Arrival notice, terminal, discharge date", party: "Shipping line", days: 10, pay: 3 },
  examination: { key: "examination", title: "Customs examination", proof: "Exam date and result", party: "Nigeria Customs", days: 4, hint: "If Customs raises a debit note, it is billed separately with the official notice." },
  customs_release: { key: "customs_release", title: "Customs released", proof: "Release document", party: "Nigeria Customs", days: 2 },
  terminal_release: { key: "terminal_release", title: "Terminal and line released", proof: "DO, TDO and receipts", party: "Terminal", days: 2 },
  gate_out: { key: "gate_out", title: "Out of port, on the way", proof: "Gate-out time, driver, final quote vs actual", party: "Clear Now Now", days: 1 },
  delivered: { key: "delivered", title: "Delivered", proof: "Handover photos, signed note, paper pack", party: "Clear Now Now", days: 1 },
  docs_handover: { key: "docs_handover", title: "Documents handed over", proof: "Signed handover checklist", party: "Clear Now Now", days: 2 },
  released_port: { key: "released_port", title: "Released to you at the port", proof: "Signed release note, paper pack", party: "You", days: 1 },
  empty_returned: { key: "empty_returned", title: "Empty container returned", proof: "Empty return (ERA) receipt, deposit refund request", party: "Clear Now Now", days: 3, hint: "Container detention runs until the empty box is back with the shipping line." },
};

/** Container and general cargo: same engine, cargo wording, and the empty container's return at the end. */
const CARGO_TITLES: Partial<Record<StageKey, Partial<Base>>> = {
  docs_checked: { title: "Commercial documents checked", proof: "Commercial invoice, packing list, bill of lading, HS code and permits checked by the licensed agent" },
  us_pickup: { title: "Cargo collected at origin", proof: "Collection note, photos, packing list", party: "Our origin partner" },
  export_filed: { title: "Export papers filed at origin", proof: "Export declaration, booking confirmation", party: "Our origin partner" },
  sailed: { title: "Container loaded and sailed", proof: "Container and seal number, bill of lading, vessel and ETA" },
  arrived: { title: "Container arrived in Lagos", proof: "Vessel discharge, terminal name" },
  examination: { title: "Customs examination of the container", proof: "Examination record, any debit note" },
  gate_out: { title: "Container out of the port", proof: "Gate pass, truck and driver details" },
  delivered: { title: "Delivered and unloaded", proof: "Receiver's one-time code, signature and photos" },
  released_port: { title: "Container released to you at the port", proof: "Signed release note, paper pack" },
};
type CargoArg = { container: string } | null | undefined | false;

const LISTS: Record<Service, StageKey[]> = {
  full: ["booked", "docs_checked", "firm_quote", "form_m", "us_pickup", "export_filed", "sailed", "paar", "duty_paid", "arrived", "examination", "customs_release", "terminal_release", "gate_out", "delivered"],
  ship_only: ["booked", "docs_checked", "firm_quote", "form_m", "us_pickup", "export_filed", "sailed", "arrived", "docs_handover"],
  ship_support: ["booked", "docs_checked", "firm_quote", "form_m", "us_pickup", "export_filed", "sailed", "arrived", "docs_handover"],
  clear_only: ["booked", "docs_checked", "firm_quote", "form_m", "paar", "duty_paid", "arrived", "examination", "customs_release", "terminal_release", "released_port"],
  clear_deliver: ["booked", "docs_checked", "firm_quote", "form_m", "paar", "duty_paid", "arrived", "examination", "customs_release", "terminal_release", "gate_out", "delivered"],
};

/** Per-service wording changes. */
const TITLE_OVERRIDES: Partial<Record<Service, Partial<Record<StageKey, Partial<Base>>>>> = {
  ship_only: { form_m: { title: "Form M confirmed (your agent)", proof: "Form M number from your agent", party: "You" } },
  ship_support: { form_m: { title: "Form M registered (with our help)" } },
  clear_only: {
    docs_checked: { title: "Bill of lading and documents checked", proof: "BL, invoice and ID checked by the licensed agent" },
    form_m: { title: "Form M confirmed", proof: "Form M number (registered before shipping)" },
  },
  clear_deliver: {
    docs_checked: { title: "Bill of lading and documents checked", proof: "BL, invoice and ID checked by the licensed agent" },
    form_m: { title: "Form M confirmed", proof: "Form M number (registered before shipping)" },
  },
};

/** Bills raised by a stage that isn't the default (balance of fee before release for clear-only). */
const PAY_OVERRIDES: Partial<Record<Service, Partial<Record<StageKey, PayStage | null>>>> = {
  full: { terminal_release: 4 },
  clear_deliver: { terminal_release: 4 },
  clear_only: { terminal_release: 4 },
  ship_only: { paar: null, arrived: null },
  ship_support: { paar: null, arrived: null },
};

export function stagesFor(service: Service, cargo?: CargoArg): StageDef[] {
  let list = LISTS[service] ?? LISTS.full;
  if (cargo) {
    // Full containers we deliver come back empty to the shipping line; shared loads and port releases don't.
    if (cargo.container !== "shared" && weDeliver(service)) list = [...list, "empty_returned"];
  }
  return list.map((key, i) => {
    const base = pickSet(
      { ...S[key], ...(TITLE_OVERRIDES[service]?.[key] ?? {}), ...(cargo ? (CARGO_TITLES[key] ?? {}) : {}) },
      contentOverrides().stages?.[cargo ? (`cargo_${service}` as Service) : service]?.[key] as Partial<Base> | undefined,
    );
    const po = PAY_OVERRIDES[service]?.[key];
    const pay = po === null ? undefined : po ?? base.pay;
    return { ...base, pay, no: i + 1 };
  });
}

export const stageByKey = (service: Service, key: StageKey, cargo?: CargoArg) => stagesFor(service, cargo).find((s) => s.key === key) ?? null;
export const stageNo = (service: Service, key: StageKey) => stageByKey(service, key)?.no ?? 0;

export function stageTitle(service: Service, no: number, cargo?: CargoArg) {
  return stagesFor(service, cargo).find((s) => s.no === no)?.title ?? `Stage ${no}`;
}

/** Stage-3-style check: has this file reached (completed) the given stage? */
export const reached = (service: Service, current: number, key: StageKey) => {
  const n = stageNo(service, key);
  return n > 0 && current >= n;
};

export const isClearing = (s: Service) => s === "clear_only" || s === "clear_deliver";
export const isShipOnly = (s: Service) => s === "ship_only" || s === "ship_support";
/** Services where we take the car through Customs and the port (so port free days apply). */
export const weClear = (s: Service) => s === "full" || isClearing(s);
export const weDeliver = (s: Service) => s === "full" || s === "clear_deliver";
export const weShip = (s: Service) => !isClearing(s);

/* ---------------- Payment schedule ---------------- */

export type PayStageInfo = { title: string; short: string; covers: string };
export function payStagesFor(service: Service): Record<PayStage, PayStageInfo> {
  const base = basePayStages(service);
  const o = contentOverrides().pay?.[service];
  if (!o) return base;
  return { 1: pickSet(base[1], o[1]), 2: pickSet(base[2], o[2]), 3: pickSet(base[3], o[3]), 4: pickSet(base[4], o[4]) };
}

function basePayStages(service: Service): Record<PayStage, PayStageInfo> {
  if (isShipOnly(service))
    return {
      1: { title: "Payment 1 · Quote accepted", short: "Shipping and booking", covers: "Our fee, US towing, export filing, ocean freight and insurance" },
      2: { title: "Payment 2", short: "Not used", covers: "" },
      3: { title: "Payment 3", short: "Not used", covers: "" },
      4: { title: "Payment 4", short: "Not used", covers: "" },
    };
  const clear = isClearing(service);
  return {
    1: clear
      ? { title: "Payment 1 · Quote accepted", short: "Booking", covers: "The booking part of our fee" }
      : { title: "Payment 1 · Quote accepted", short: "Shipping and booking", covers: "US towing, export filing, ocean freight, insurance and the booking part of our fee" },
    2: { title: "Payment 2 · PAAR issued", short: "Customs duty", covers: "Duty, levies and VAT exactly as assessed on the PAAR, paid to Customs through the bank" },
    3: { title: "Payment 3 · Car arrives", short: "Port clearance", covers: "Licensed agent, terminal, shipping line and port charges" },
    4: weDeliver(service)
      ? { title: "Payment 4 · Before gate-out", short: "Final delivery", covers: "Door delivery and the balance of our fee" }
      : { title: "Payment 4 · Before release", short: "Release", covers: "Balance of our fee" },
  };
}

const BASE_SERVICE_LABEL: Record<Service, string> = {
  full: "Full service (ship, clear, deliver)",
  ship_only: "Ship only",
  ship_support: "Ship plus support",
  clear_only: "Clearing only",
  clear_deliver: "Clearing and delivery",
};
/** Service names: the owner's wording from Staff > Wording, else the default. */
export const SERVICE_LABEL: Record<Service, string> = new Proxy(BASE_SERVICE_LABEL, {
  get: (t, k: string) => contentOverrides().services?.[k as Service]?.label || t[k as Service],
});
export const DEFAULT_SERVICE_LABEL = BASE_SERVICE_LABEL;
/** Stage defaults without the owner's wording, for the editor's placeholders. */
export function defaultStagesFor(service: Service) {
  const saved = contentOverrides();
  setContentOverrides({});
  try {
    return stagesFor(service);
  } finally {
    setContentOverrides(saved);
  }
}
export function defaultPayStagesFor(service: Service) {
  return basePayStages(service);
}


/* ---------------- Documents ---------------- */

export type DocDef = { kind: string; label: string; required: boolean; sensitive: boolean };
const SHIP_DOCS: DocDef[] = [
  { kind: "id", label: "Valid ID (passport, NIN slip or driver's licence)", required: true, sensitive: true },
  { kind: "tin", label: "Tax ID (TIN) for the Form M. Your BVN goes to your bank directly, never to us.", required: true, sensitive: true },
  { kind: "title", label: "US title (original to follow, copy now)", required: true, sensitive: false },
  { kind: "invoice", label: "Bill of sale or auction invoice", required: true, sensitive: false },
  { kind: "lien", label: "Lienholder letter, only if the car was financed", required: false, sensitive: false },
];
const CLEAR_DOCS: DocDef[] = [
  { kind: "id", label: "Valid ID of the importer named on the bill of lading", required: true, sensitive: true },
  { kind: "tin", label: "Tax ID (TIN) of the importer", required: true, sensitive: true },
  { kind: "bl", label: "Bill of lading (original or telex release)", required: true, sensitive: false },
  { kind: "invoice", label: "Purchase invoice or bill of sale", required: true, sensitive: false },
  { kind: "form_m", label: "Form M approval (if already registered)", required: false, sensitive: false },
  { kind: "title", label: "Title or export certificate", required: false, sensitive: false },
];
/** Containers and general cargo. Used for cargo files; editable in Staff > Wording like the others. */
const CARGO_DOCS: DocDef[] = [
  { kind: "id", label: "Valid ID of the importer", required: true, sensitive: true },
  { kind: "tin", label: "Tax ID (TIN) of the importer", required: true, sensitive: true },
  { kind: "invoice", label: "Commercial invoice", required: true, sensitive: false },
  { kind: "packing", label: "Packing list", required: true, sensitive: false },
  { kind: "bl", label: "Bill of lading (original or telex release)", required: true, sensitive: false },
  { kind: "form_m", label: "Form M approval (if already registered)", required: false, sensitive: false },
  { kind: "permits", label: "SONCAP, NAFDAC or other permits the goods need", required: false, sensitive: false },
];
export const cargoDocChecklist = (): DocDef[] => {
  const o = contentOverrides().docs;
  return o ? CARGO_DOCS.map((d) => pickSet(d, o[`cargo:${d.kind}`] as Partial<DocDef> | undefined)) : CARGO_DOCS;
};
export const docChecklist = (service: Service, cargo?: CargoArg): DocDef[] => {
  if (cargo) return cargoDocChecklist();
  const o = contentOverrides().docs;
  const clear = isClearing(service);
  const list = clear ? CLEAR_DOCS : SHIP_DOCS;
  return o ? list.map((d) => pickSet(d, o[(clear ? "clear:" : "") + d.kind] as Partial<DocDef> | undefined)) : list;
};
/** Both checklists with their override keys, for the Wording editor. */
export const DOC_LISTS = {
  ship: SHIP_DOCS.map((d) => ({ ...d, okey: d.kind })),
  clear: CLEAR_DOCS.map((d) => ({ ...d, okey: `clear:${d.kind}` })),
  cargo: CARGO_DOCS.map((d) => ({ ...d, okey: `cargo:${d.kind}` })),
};
/** Older code paths. */
export const DOC_CHECKLIST = SHIP_DOCS;
export const SENSITIVE_KINDS = new Set(["id", "tin"]);

/* ---------------- Stage gates (configurable in Admin > Stage gates) ---------------- */

export type Gate = { pay: PayStage[]; docs: string[]; review: boolean };
export type GateConfig = Partial<Record<Service, Partial<Record<StageKey, Gate>>>>;

/** Starting gates: a stage can't complete until these are in, unless an authorised user overrides with a reason. */
export function defaultGates(service: Service, cargo?: CargoArg): Partial<Record<StageKey, Gate>> {
  const docs = docChecklist(service, cargo).filter((d) => d.required).map((d) => d.kind);
  const g: Partial<Record<StageKey, Gate>> = {
    docs_checked: { pay: [], docs, review: true },
  };
  if (isShipOnly(service)) {
    g.us_pickup = { pay: [1], docs: [], review: false };
    g.docs_handover = { pay: [1], docs: [], review: false };
    return g;
  }
  if (weShip(service)) g.us_pickup = { pay: [1], docs: [], review: false };
  else g.paar = { pay: [1], docs: [], review: false };
  g.duty_paid = { pay: [2], docs: [], review: false };
  g.terminal_release = { pay: [3], docs: [], review: false };
  if (weDeliver(service)) g.gate_out = { pay: [4], docs: [], review: false };
  else g.released_port = { pay: [4], docs: [], review: false };
  return g;
}

export function gatesFor(service: Service, cfg: GateConfig | null | undefined, cargo?: CargoArg) {
  const g = { ...defaultGates(service, cargo), ...(cfg?.[service] ?? {}) };
  // Cargo files check the cargo documents, whatever the car gate says.
  if (cargo && g.docs_checked) g.docs_checked = { ...g.docs_checked, docs: cargoDocChecklist().filter((d) => d.required).map((d) => d.kind) };
  return g;
}

export const ALL_SERVICES: Service[] = ["full", "ship_only", "ship_support", "clear_only", "clear_deliver"];

/**
 * v1 numbered the full service in 14 stages with Form M after sailing. Map an old stage
 * number to the new layout (used once when an older database is upgraded).
 */
export function migrateStageV1(service: Service, oldNo: number): number {
  if (service === "ship_only") {
    // old: 1..9 = booked..arrived (with old 7 Form M/PAAR, 8 duty), 10 = handover
    const map: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 6, 6: 7, 7: 7, 8: 7, 9: 8, 10: 9 };
    return map[oldNo] ?? oldNo;
  }
  // full and ship_support used the same 14 stages
  const map: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 11, 11: 12, 12: 13, 13: 14, 14: 15 };
  if (service === "ship_support") {
    const ss: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 6, 6: 7, 7: 7, 8: 7, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 9 };
    return ss[oldNo] ?? oldNo;
  }
  return map[oldNo] ?? oldNo;
}
