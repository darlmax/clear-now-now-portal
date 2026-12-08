import "server-only";
import { db, nowIso } from "./db";
import { notifyStaff, sendEmail, sendSms } from "./notify";
import { normRole } from "./roles";
import { getConfig } from "./settings";
import type { Approval, Profile } from "./types";

/**
 * Founders' governance (the owner's second review and the proposed Founders' Agreement, 8 Dec 2026).
 *
 * - Founders are the active Owner accounts. They have equal rights.
 * - Neither founder may change access, roles, profit shares, banking details or these rules alone.
 * - Spending: either founder up to the limit (₦100,000 to start) for budgeted costs; both founders above it,
 *   and always both for refunds, Customs and supplier payments, founder salaries and allowances,
 *   loans, distributions and banking changes.
 * - A jointly appointed finance officer has no authority alone. With ONE founder, when the other founder
 *   is unavailable, the officer may co-approve an essential payment up to the emergency cap (₦500,000)
 *   with evidence; both founders are alerted at once; it must be reconciled within 48 hours; and it can
 *   never be a distribution, a personal expense, a founder allowance or a transfer to a founder.
 *
 * With fewer than two founders on the system (first set-up), "both founders" means the one founder,
 * and every screen says so. The Launch gate stays red until there are two.
 */

export type { Governance } from "./governance-defaults";
export { GOVERNANCE_DEFAULT } from "./governance-defaults";
import { GOVERNANCE_DEFAULT, type Governance } from "./governance-defaults";

export async function getGovernance(): Promise<Governance> {
  return { ...GOVERNANCE_DEFAULT, ...((await getConfig("governance")) ?? {}) };
}

export const isFounder = (p: Pick<Profile, "role"> | null | undefined) => !!p && normRole(p.role) === "owner";

export async function founders(): Promise<Profile[]> {
  const all = (await db.list("profiles")).filter((p) => p.active && isFounder(p));
  // On the test site, the demo Owner stops counting as a founder once two real founder accounts exist.
  const real = all.filter((p) => !p.email.endsWith("@clearnownow.test"));
  return real.length >= 2 ? real : all;
}

/** What a request needs: one founder, or every founder. */
export type Need = "either" | "both";

export type Sign = { id: string; name: string; as: "founder" | "officer"; at: string };
export type GovState = {
  need: Need;
  /** May the officer stand in for an unavailable founder? */
  emergencyOk: boolean;
  /** Why an emergency is not allowed for this request (shown to signers). */
  emergencyBlock: string | null;
  signs: Sign[];
  /** Set once completed under the emergency rule. */
  emergency?: { reconcile_by: string; reconciled_at: string | null; reconciled_by: string | null } | null;
  /** Warnings worth showing (possible split payment). */
  flags?: string[];
};

/** Approval kinds the founders' rules govern. Others (rates, bills to clients, transfer confirmations) keep the maker-checker rule. */
export const FOUNDER_KINDS = new Set<Approval["kind"]>(["protected", "expense", "refund", "supplier_payment"]);

export function govOf(a: Approval): GovState | null {
  const g = (a.payload as { _gov?: GovState })._gov;
  return g ?? null;
}

/** Builds the starting state for a new request. The requester's own signature counts if they are a founder. */
export function newGovState(
  requester: Pick<Profile, "id" | "full_name" | "role">,
  need: Need,
  opts: { amount?: number | null; category?: string; emergencyAllowed?: boolean; flags?: string[] },
  gov: Governance,
): GovState {
  let emergencyBlock: string | null = null;
  if (!opts.emergencyAllowed) emergencyBlock = "This kind of decision can't use the emergency rule.";
  else if (opts.amount != null && opts.amount > gov.emergency_cap) emergencyBlock = `Above the ₦${gov.emergency_cap.toLocaleString()} emergency cap.`;
  else if (opts.category && [...gov.emergency_excluded, ...gov.founder_pay_categories].some((c) => c.toLowerCase() === opts.category!.toLowerCase()))
    emergencyBlock = "Founder pay, personal costs, dividends and transfers to a founder can never be paid under the emergency rule.";
  return {
    need,
    emergencyOk: !emergencyBlock && !!gov.finance_officer_id,
    emergencyBlock: emergencyBlock ?? (gov.finance_officer_id ? null : "No finance officer has been appointed yet."),
    signs: isFounder(requester) ? [{ id: requester.id, name: requester.full_name, as: "founder", at: nowIso() }] : [],
    emergency: null,
    flags: opts.flags ?? [],
  };
}

/** Is the request fully signed? Returns how it completed, or null. */
export function completion(st: GovState, founderIds: string[]): "normal" | "emergency" | null {
  const fs = new Set(st.signs.filter((s) => s.as === "founder").map((s) => s.id));
  const live = founderIds.filter(Boolean);
  if (st.need === "either") return fs.size >= 1 ? "normal" : null;
  // Both founders: every active founder has signed. With one founder on the system, that one is enough.
  if (live.length > 0 && live.every((id) => fs.has(id))) return "normal";
  if (live.length === 0 && fs.size > 0) return "normal";
  // Emergency: one founder plus the finance officer, within the cap, with evidence.
  if (st.emergencyOk && fs.size >= 1 && st.signs.some((s) => s.as === "officer")) return "emergency";
  return null;
}

/** Can this person add their signature? Returns the capacity they sign in, or why not. */
export function signAs(
  user: Pick<Profile, "id" | "role" | "active">,
  a: Approval,
  st: GovState,
  gov: Governance,
  opts: { targetId?: string | null; hasEvidence?: boolean } = {},
): { as: "founder" | "officer" } | { error: string } {
  if (a.status !== "pending") return { error: "This request has already been decided." };
  if (st.signs.some((s) => s.id === user.id)) return { error: "You have already approved this. It now needs the other founder." };
  if (isFounder(user)) {
    if (opts.targetId && opts.targetId === user.id && st.need === "both") {
      // A founder may agree to a change to their own account (both founders must agree); they just can't do it alone.
    }
    return { as: "founder" };
  }
  if (gov.finance_officer_id && user.id === gov.finance_officer_id) {
    if (!st.emergencyOk) return { error: st.emergencyBlock ?? "The finance officer can't approve this." };
    if (st.need !== "both") return { error: "A founder approves this. The finance officer only co-signs emergencies." };
    if (!st.signs.some((s) => s.as === "founder")) return { error: "The finance officer can only co-approve together with one founder. A founder must approve first." };
    if (!opts.hasEvidence) return { error: "Emergency payments need the invoice and evidence of urgency attached." };
    if (a.requested_by === user.id) return { error: "The finance officer can't approve their own request." };
    return { as: "officer" };
  }
  return { error: st.need === "both" ? "Both founders must approve this." : "A founder must approve this." };
}

export function needLabel(st: GovState, founderCount: number) {
  if (st.need === "either") return "Either founder";
  return founderCount < 2 ? "Both founders (only one founder on the system yet)" : "Both founders";
}

/** Alerts both founders straight away (email and SMS) when the emergency rule is used. */
export async function alertFounders(subject: string, text: string, link: string) {
  const fs = await founders();
  for (const f of fs) {
    await sendEmail(f.id, f.email, `[Clear Now Now founders] ${subject}`, `${text}\n\nOpen: ${link}`, { private: true });
    if (f.phone) await sendSms(f.id, f.phone, `Clear Now Now: ${subject}. ${text}`.slice(0, 300));
  }
  await notifyStaff(subject, text, link, "audit.view");
}

/** Spending rule for an expense: either founder up to the limit; both above it, for founder pay, or when it looks split. */
export async function expenseNeed(e: { amount_ngn: number; category: string; created_by: string | null; spent_on: string }, gov: Governance) {
  const flags: string[] = [];
  if (gov.founder_pay_categories.some((c) => c.toLowerCase() === e.category.toLowerCase())) return { need: "both" as Need, flags: ["Founder salaries, allowances and benefits need both founders."] };
  if (e.amount_ngn > gov.either_limit) return { need: "both" as Need, flags };
  // Splitting check: same category, same person, within the window, together above the limit.
  const since = new Date(new Date(`${e.spent_on}T00:00:00`).getTime() - gov.split_window_days * 86_400_000).toISOString().slice(0, 10);
  const recent = (await db.list("expenses")).filter(
    (x) => x.kind === "expense" && x.status === "active" && x.approval !== "rejected" && x.category === e.category && x.created_by === e.created_by && x.spent_on >= since && x.spent_on <= e.spent_on,
  );
  const sum = recent.reduce((a, x) => a + Number(x.amount_ngn), 0) + e.amount_ngn;
  if (sum > gov.either_limit) {
    flags.push(`Possible split payment: ${recent.length + 1} "${e.category}" costs by the same person within ${gov.split_window_days} days add up to ₦${Math.round(sum).toLocaleString()}, above the ₦${gov.either_limit.toLocaleString()} limit. Both founders must approve.`);
    return { need: "both" as Need, flags };
  }
  return { need: "either" as Need, flags };
}
