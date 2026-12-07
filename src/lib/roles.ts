import type { Role, StaffRole } from "./types";

/**
 * Who may do what (pre-launch report, section 05). Checked on the server in every
 * action and page, never only by hiding buttons. "admin" (the v1 staff role) reads as owner.
 */
export const PERMS = {
  "shipments.view": "See every client file",
  "shipments.assign": "Assign files to staff and set the escalation owner",
  "stages.complete": "Complete stages with proof",
  "stages.correct": "Correct an earlier stage record (history kept)",
  "stages.override": "Complete a stage past an unmet payment or document gate, with a reason",
  "updates.post": "Post updates, delays and issues",
  "messages.client": "Message clients",
  "notes.internal": "Write internal staff notes",
  "firmquote.send": "Send the stage 3 firm quote",
  "review.clear": "Clear manual reviews (unknown vehicle, title, class)",
  "docs.sensitive": "Open ID and tax documents",
  "bills.raise": "Raise extra bills and debit notes (needs approval)",
  "costs.record": "Record real costs with receipts (needs approval)",
  "payments.confirm": "Submit a bank transfer as paid (needs a second approver)",
  "refunds.request": "Ask for a refund (needs approval)",
  "approvals.finance": "Approve payments, bills, costs, refunds and supplier payments",
  "rates.propose": "Propose rate and exchange-rate changes",
  "rates.approve": "Approve rate and exchange-rate changes",
  "finance.view": "See the finance dashboard and exports",
  "audit.view": "See the audit log",
  "users.manage": "Add staff, change roles, switch off access",
  "system.view": "See the system check and settings",
  "settings.edit": "Edit company details, stage gates, free days and policies",
  "cargo.manage": "Handle container cargo enquiries",
} as const;
export type Perm = keyof typeof PERMS;

const ALL = Object.keys(PERMS) as Perm[];
const MATRIX: Record<StaffRole, Perm[]> = {
  owner: ALL,
  finance: [
    "shipments.view", "messages.client", "notes.internal", "bills.raise", "costs.record", "payments.confirm", "refunds.request",
    "approvals.finance", "rates.propose", "rates.approve", "finance.view", "audit.view",
  ],
  operations: [
    "shipments.view", "shipments.assign", "stages.complete", "stages.correct", "stages.override", "updates.post", "messages.client", "notes.internal", "firmquote.send",
    "docs.sensitive", "bills.raise", "costs.record", "rates.propose", "cargo.manage",
  ],
  agent: [
    "shipments.view", "stages.complete", "stages.correct", "updates.post", "messages.client", "notes.internal", "firmquote.send", "review.clear",
    "docs.sensitive", "bills.raise", "costs.record", "rates.propose", "cargo.manage",
  ],
  support: ["shipments.view", "updates.post", "messages.client", "notes.internal"],
};

export const STAFF_ROLES: StaffRole[] = ["owner", "finance", "operations", "agent", "support"];
export const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  finance: "Finance",
  operations: "Operations",
  agent: "Licensed agent",
  support: "Support",
  customer: "Client",
  admin: "Owner",
};
export const ROLE_NOTE: Record<StaffRole, string> = {
  owner: "Everything, including staff access, settings and approvals.",
  finance: "Payments, bills, refunds, costs and approvals; finance dashboard; audit log.",
  operations: "Moves files on with proof, firm quotes, updates, extra bill requests.",
  agent: "Clearing stages, manual reviews of vehicles and documents, duty rates.",
  support: "Reads files, messages clients and leaves internal notes. No money or documents.",
};

export const normRole = (r: Role): Role => (r === "admin" ? "owner" : r);
export const isStaff = (r: Role | undefined | null) => !!r && r !== "customer";
export function can(role: Role | undefined | null, perm: Perm) {
  if (!role || role === "customer") return false;
  return MATRIX[normRole(role) as StaffRole]?.includes(perm) ?? false;
}
export const permsOf = (role: Role) => (isStaff(role) ? MATRIX[normRole(role) as StaffRole] : []);
