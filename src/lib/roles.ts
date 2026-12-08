import type { Role, StaffRole } from "./types";

/**
 * Who may do what (pre-launch report, section 05). Checked on the server in every
 * action and page, never only by hiding buttons. "admin" (the v1 staff role) reads as owner.
 *
 * The matrix below is the starting point. The owner can change any role's permissions and
 * add new roles in Staff > Roles; those changes are loaded per request (see setRoleOverrides).
 * The Owner role always keeps every permission, so the business can't lock itself out.
 */
export const PERMS = {
  "shipments.view": "See every client file",
  "shipments.assign": "Assign files to staff and set the escalation owner",
  "stages.complete": "Complete stages with proof",
  "stages.correct": "Correct an earlier stage record (history kept)",
  "stages.override": "Complete a stage past an unmet payment or document gate, with a reason",
  "updates.post": "Post updates, delays and issues",
  "firmquote.send": "Send the stage 3 firm quote",
  "review.clear": "Clear manual reviews (unknown vehicle, title, class)",
  "messages.client": "Message clients",
  "notes.internal": "Write internal staff notes",
  "docs.sensitive": "Open ID and tax documents",
  "bills.raise": "Raise extra bills and debit notes (needs approval)",
  "costs.record": "Record real costs with receipts (needs approval)",
  "payments.confirm": "Submit a bank transfer as paid (needs a second approver)",
  "refunds.request": "Ask for a refund (needs approval)",
  "approvals.finance": "Approve payments, bills, costs, refunds and supplier payments",
  "rates.view": "See rate tables and exchange rates",
  "rates.propose": "Propose rate and exchange-rate changes",
  "rates.approve": "Approve rate and exchange-rate changes",
  "finance.view": "See the finance dashboard",
  "finance.export": "Download finance spreadsheets",
  "pnl.view": "See the profit and loss report and profit share",
  "expenses.record": "Record running costs and other income",
  "profitshare.manage": "Set what stays in the business and each partner's share",
  "analytics.view": "See the business analytics dashboard",
  "analytics.export": "Download analytics spreadsheets",
  "cargo.manage": "Handle container cargo enquiries",
  "audit.view": "See the audit log",
  "audit.export": "Download the audit log",
  "system.view": "See settings, launch gate and system check",
  "settings.edit": "Edit company details, stage gates, free days and policies",
  "content.edit": "Edit website wording, photos and client messages",
  "users.manage": "Add staff, change roles, switch off access",
  "roles.manage": "Change what each role can see and do (owner only)",
} as const;
export type Perm = keyof typeof PERMS;
export const ALL_PERMS = Object.keys(PERMS) as Perm[];

/** What kind of privilege a permission is, for the roles screen. */
export type Level = "view" | "act" | "approve" | "export" | "manage";
export const LEVEL_LABEL: Record<Level, string> = { view: "View", act: "Create / edit", approve: "Approve", export: "Export", manage: "Manage" };

/** Modules of the staff area and the permissions inside each. */
export const MODULES: { key: string; label: string; perms: [Perm, Level][] }[] = [
  { key: "files", label: "Client files and stages", perms: [["shipments.view", "view"], ["shipments.assign", "manage"], ["stages.complete", "act"], ["stages.correct", "act"], ["stages.override", "approve"], ["updates.post", "act"], ["firmquote.send", "act"], ["review.clear", "approve"]] },
  { key: "contact", label: "Client messages and notes", perms: [["messages.client", "act"], ["notes.internal", "act"]] },
  { key: "docs", label: "Sensitive documents", perms: [["docs.sensitive", "view"]] },
  { key: "money", label: "Bills, payments and refunds", perms: [["bills.raise", "act"], ["costs.record", "act"], ["payments.confirm", "act"], ["refunds.request", "act"], ["approvals.finance", "approve"]] },
  { key: "rates", label: "Rates and exchange rates", perms: [["rates.view", "view"], ["rates.propose", "act"], ["rates.approve", "approve"]] },
  { key: "finance", label: "Finance dashboard", perms: [["finance.view", "view"], ["finance.export", "export"]] },
  { key: "pnl", label: "Profit and loss", perms: [["pnl.view", "view"], ["expenses.record", "act"], ["profitshare.manage", "manage"]] },
  { key: "analytics", label: "Business analytics", perms: [["analytics.view", "view"], ["analytics.export", "export"]] },
  { key: "cargo", label: "Container cargo enquiries", perms: [["cargo.manage", "act"]] },
  { key: "audit", label: "Audit log", perms: [["audit.view", "view"], ["audit.export", "export"]] },
  { key: "settings", label: "Settings and website wording", perms: [["system.view", "view"], ["settings.edit", "act"], ["content.edit", "act"]] },
  { key: "staff", label: "Staff and roles", perms: [["users.manage", "manage"], ["roles.manage", "manage"]] },
];

/** Only the owner holds these; they can't be given to another role (no one can raise their own access). */
export const OWNER_ONLY: Perm[] = ["roles.manage"];

export const DEFAULT_MATRIX: Record<StaffRole, Perm[]> = {
  owner: ALL_PERMS,
  finance: [
    "shipments.view", "messages.client", "notes.internal", "bills.raise", "costs.record", "payments.confirm", "refunds.request",
    "approvals.finance", "rates.view", "rates.propose", "rates.approve", "finance.view", "finance.export", "pnl.view", "expenses.record", "analytics.view", "analytics.export", "audit.view", "audit.export",
  ],
  operations: [
    "shipments.view", "shipments.assign", "stages.complete", "stages.correct", "stages.override", "updates.post", "messages.client", "notes.internal", "firmquote.send",
    "docs.sensitive", "bills.raise", "costs.record", "rates.view", "rates.propose", "cargo.manage",
  ],
  agent: [
    "shipments.view", "stages.complete", "stages.correct", "updates.post", "messages.client", "notes.internal", "firmquote.send", "review.clear",
    "docs.sensitive", "bills.raise", "costs.record", "rates.view", "rates.propose", "cargo.manage",
  ],
  support: ["shipments.view", "updates.post", "messages.client", "notes.internal"],
};

export const STAFF_ROLES: StaffRole[] = ["owner", "finance", "operations", "agent", "support"];
const BASE_LABEL: Record<string, string> = {
  owner: "Owner",
  finance: "Finance",
  operations: "Operations",
  agent: "Licensed agent",
  support: "Support",
  customer: "Client",
  admin: "Owner",
};
const BASE_NOTE: Record<StaffRole, string> = {
  owner: "Everything, including staff access, roles, settings and approvals.",
  finance: "Payments, bills, refunds, costs and approvals; finance and analytics; audit log.",
  operations: "Moves files on with proof, firm quotes, updates, extra bill requests.",
  agent: "Clearing stages, manual reviews of vehicles and documents, duty rates.",
  support: "Reads files, messages clients and leaves internal notes. No money or documents.",
};

/** A role as saved in Staff > Roles. Built-in roles can be changed; added roles have keys starting "r_". */
export type RoleDef = { label: string; note: string; perms: Perm[] };
export type RoleOverrides = Record<string, Partial<RoleDef>>;

let overrides: RoleOverrides = {};
/** Loaded with the rest of the saved settings at the start of each request. */
export const setRoleOverrides = (o: RoleOverrides | null | undefined) => {
  overrides = o && typeof o === "object" ? o : {};
};
export const roleOverrides = () => overrides;

export const isCustomRole = (r: string) => /^r_[a-z0-9_]{1,14}$/.test(r);
export const normRole = (r: Role): Role => (r === "admin" ? "owner" : r);
export const isStaff = (r: Role | undefined | null) => !!r && r !== "customer";

const clean = (perms: unknown): Perm[] => (Array.isArray(perms) ? perms.filter((p): p is Perm => p in PERMS && !OWNER_ONLY.includes(p as Perm)) : []);

/** Every staff role in use: the five built in, then any the owner added. */
export function staffRoles(): string[] {
  return [...STAFF_ROLES, ...Object.keys(overrides).filter((k) => isCustomRole(k) && overrides[k]?.label)];
}

export function permsOf(role: Role | string): Perm[] {
  const r = normRole(role as Role) as string;
  if (!isStaff(r as Role)) return [];
  if (r === "owner") return ALL_PERMS;
  const o = overrides[r];
  if (o?.perms) return clean(o.perms);
  return (DEFAULT_MATRIX as Record<string, Perm[]>)[r] ?? [];
}

export function can(role: Role | undefined | null, perm: Perm) {
  if (!role || role === "customer") return false;
  return permsOf(role).includes(perm);
}

const label = (r: string) => overrides[normRole(r as Role) as string]?.label?.trim() || BASE_LABEL[r] || (isCustomRole(r) ? r.slice(2).replace(/_/g, " ") : r);
/** Role names, including any the owner renamed or added. */
export const ROLE_LABEL: Record<string, string> = new Proxy({} as Record<string, string>, { get: (_, k: string) => label(k) });
export const ROLE_NOTE: Record<string, string> = new Proxy({} as Record<string, string>, {
  get: (_, k: string) => overrides[k]?.note?.trim() || BASE_NOTE[k as StaffRole] || "",
});
export const DEFAULT_ROLE_LABEL = BASE_LABEL;
export const DEFAULT_ROLE_NOTE = BASE_NOTE;
