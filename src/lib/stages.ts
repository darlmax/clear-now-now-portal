import type { PayStage, Service } from "./types";

export type StageDef = {
  no: number;
  title: string;
  proof: string;
  pay?: PayStage;
  payNote?: string;
};

/** The 14 portal stages from blueprint v1.1, section 5. */
export const STAGES: StageDef[] = [
  { no: 1, title: "Booked from instant quote", proof: "Saved quote, document checklist" },
  { no: 2, title: "Documents and car checked", proof: "Pass, or list of fixes" },
  { no: 3, title: "Firm quote accepted", proof: "Quote confirmed or re-issued, signed agreement", pay: 1 },
  { no: 4, title: "Car collected in the US", proof: "Pickup photos, condition report" },
  { no: 5, title: "Export papers filed", proof: "ITN, booking confirmation" },
  { no: 6, title: "Loaded and sailed", proof: "Vessel, bill of lading, ETA" },
  { no: 7, title: "Form M and PAAR", proof: "Form M number, PAAR copy, duty vs quote", pay: 2 },
  { no: 8, title: "Duty paid", proof: "Official duty receipt" },
  { no: 9, title: "Arrived in Lagos", proof: "Arrival date, terminal, 30-day clock", pay: 3 },
  { no: 10, title: "Customs examination", proof: "Exam date and result", payNote: "Only if debit note" },
  { no: 11, title: "Customs released", proof: "Release document" },
  { no: 12, title: "Terminal and line released", proof: "DO, TDO and receipts" },
  { no: 13, title: "Out of port, on the way", proof: "Gate-out time, driver, final quote vs actual", pay: 4 },
  { no: 14, title: "Delivered", proof: "Handover photos, signed note, paper pack" },
];

/** Ship-only clients end at "Documents handed over" after stage 9. */
export const SHIP_ONLY_FINAL: StageDef = {
  no: 10,
  title: "Documents handed over",
  proof: "Signed handover checklist",
};

export function stagesFor(service: Service): StageDef[] {
  if (service === "ship_only") return [...STAGES.slice(0, 9), SHIP_ONLY_FINAL];
  return STAGES;
}

export function stageTitle(service: Service, no: number) {
  return stagesFor(service).find((s) => s.no === no)?.title ?? `Stage ${no}`;
}

export const PAY_STAGES: Record<PayStage, { title: string; covers: string; stage: number }> = {
  1: { title: "Payment 1 · Quote accepted", covers: "Our fee (or 50%), US costs, freight and insurance", stage: 3 },
  2: { title: "Payment 2 · PAAR issued", covers: "Duty, levies and VAT exactly as assessed, paid to Customs", stage: 7 },
  3: { title: "Payment 3 · Ship arrives", covers: "Agent, terminal, shipping line and port charges", stage: 9 },
  4: { title: "Payment 4 · Before gate-out", covers: "Balance of our fee and delivery charge", stage: 13 },
};

export const SERVICE_LABEL: Record<Service, string> = {
  full: "Full service (ship, clear, deliver)",
  ship_only: "Ship only",
  ship_support: "Ship plus support",
};

export const DOC_CHECKLIST = [
  { kind: "id", label: "Valid ID (passport, NIN slip or driver's licence)" },
  { kind: "tin", label: "TIN and BVN details (for the Form M)" },
  { kind: "title", label: "US title (original to follow, copy now)" },
  { kind: "invoice", label: "Bill of sale or auction invoice" },
  { kind: "lien", label: "Lienholder letter, only if the car was financed" },
];
