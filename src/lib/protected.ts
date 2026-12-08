import "server-only";
// auth pulls in next/navigation; load it only when needed so this module can run in scripts.
const endAllSessions = async (id: string) => (await import("./auth")).endAllSessions(id);
const createResetLink = async (email: string) => (await import("./auth")).createResetLink(email);
import { randomBytes } from "node:crypto";
import { audit } from "./audit";
import { db, nowIso, uid } from "./db";
import { founders, getGovernance, isFounder, newGovState, type Governance } from "./governance";
import { sendEmail } from "./notify";
import { hashPassword } from "./password";
import { isSuperadminEmail } from "./config";
import { ROLE_LABEL, normRole, type RoleOverrides } from "./roles";
import { getConfig, setConfig, type ProfitShare } from "./settings";
import type { Approval, Profile, Role } from "./types";

/**
 * Protected changes: staff access, roles, profit shares, banking details and the governance rules.
 * A founder (or a staff member allowed to propose) only PROPOSES; the change applies when both founders
 * have approved. With one founder on the system (first set-up) it applies at once, and says so.
 */
export type ProtectedAction =
  | { action: "role_set"; user_id: string; role: Role }
  | { action: "user_active"; user_id: string; active: boolean }
  | { action: "staff_add"; email: string; full_name: string; phone: string; role: Role }
  | { action: "mfa_reset"; user_id: string }
  | { action: "roles_save"; roles: RoleOverrides }
  | { action: "profit_share"; value: ProfitShare; effective_from: string }
  | { action: "governance"; value: Partial<Governance> }
  | { action: "payouts_unfreeze" }
  | { action: "period_reopen"; period: string }
  | { action: "distribution"; distribution_id: string }
  | { action: "revenue_rule"; basis: "cash" | "delivery"; confirmed_by_accountant: boolean; note: string }
  | { action: "loan"; description: string; amount_ngn: number; due_on: string | null };

type Actor = Pick<Profile, "id" | "full_name" | "role">;

export const PROTECTED_LABEL: Record<ProtectedAction["action"], string> = {
  role_set: "Change a person's role",
  user_active: "Switch access on or off",
  staff_add: "Add a staff member",
  mfa_reset: "Reset an authenticator",
  roles_save: "Change role permissions",
  profit_share: "Change the profit share",
  governance: "Change spending limits, finance officer or bank accounts",
  payouts_unfreeze: "Unfreeze payouts",
  period_reopen: "Reopen a closed month",
  distribution: "Pay out partners' profit shares",
  revenue_rule: "Change when our fee counts as revenue",
  loan: "Take a loan or borrow",
};

/** Proposes a protected change. Returns a message for the person who asked. */
export async function requestProtected(actor: Actor, pa: ProtectedAction, summary: string, reason: string, evidence?: string | null): Promise<{ ok?: string; error?: string }> {
  const fs = await founders();
  const gov = await getGovernance();
  // First set-up: one founder (or none yet). The change applies now, and the audit log says it was applied alone.
  if (fs.length < 2 && (isFounder(actor) || fs.length === 0)) {
    await applyProtected(actor, pa);
    await audit(actor, "protected.applied_alone", "protected", pa.action, { after: { summary, ...pa }, reason: `Only one founder on the system. ${reason}`.trim() });
    return { ok: `${summary}: done. Only one founder is on the system, so it applied at once. Once the second founder is added, changes like this need both.` };
  }
  const st = newGovState(actor, "both", { emergencyAllowed: false }, gov);
  const row: Approval = {
    id: uid(),
    kind: "protected",
    status: "pending",
    summary: summary.slice(0, 250),
    payload: { ...pa, _gov: st },
    shipment_id: null,
    amount_ngn: pa.action === "distribution" ? Number((await db.get("distributions", { id: pa.distribution_id }))?.total_ngn ?? 0) : null,
    reason: reason || "—",
    evidence_path: evidence ?? null,
    requested_by: actor.id,
    requested_name: actor.full_name,
    decided_by: null,
    decided_name: null,
    decision_note: null,
    decided_at: null,
    created_at: nowIso(),
  };
  await db.insert("approvals", row);
  await audit(actor, "approval.requested", "approval", row.id, { after: { kind: "protected", action: pa.action, summary }, reason });
  const others = fs.filter((f) => f.id !== actor.id);
  for (const f of others)
    await sendEmail(f.id, f.email, `[Clear Now Now founders] Your approval is needed: ${summary}`, `${actor.full_name} proposed: ${summary}.\nReason: ${reason || "—"}\n\nNothing changes until you approve it in Staff > Approvals.`, { private: true });
  return { ok: `Sent for approval: ${summary}. It applies once ${isFounder(actor) ? "the other founder approves" : "both founders approve"}.` };
}

/** Applies an approved protected change. */
export async function applyProtected(by: Actor, pa: ProtectedAction) {
  switch (pa.action) {
    case "role_set": {
      const p = await db.get("profiles", { id: pa.user_id });
      if (!p) throw new Error("User not found.");
      if (isSuperadminEmail(p.email)) throw new Error("The superadmin account can't be demoted.");
      await db.update("profiles", { id: p.id }, { role: pa.role });
      await endAllSessions(p.id);
      await audit(by, "user.role_changed", "user", p.id, { before: { role: p.role }, after: { role: pa.role } });
      return;
    }
    case "user_active": {
      const p = await db.get("profiles", { id: pa.user_id });
      if (!p) throw new Error("User not found.");
      if (isSuperadminEmail(p.email) && !pa.active) throw new Error("The superadmin account can't be switched off.");
      await db.update("profiles", { id: p.id }, { active: pa.active });
      await db.update("credentials", { id: p.id }, { disabled: !pa.active });
      if (!pa.active) await endAllSessions(p.id);
      await audit(by, pa.active ? "user.reactivated" : "user.deactivated", "user", p.id, { before: { active: p.active }, after: { active: pa.active } });
      return;
    }
    case "staff_add": {
      const existing = await db.get("credentials", { email: pa.email });
      if (existing) {
        const p = await db.get("profiles", { id: existing.id });
        if (p) {
          await db.update("profiles", { id: p.id }, { role: pa.role, active: true });
          await db.update("credentials", { id: p.id }, { disabled: false });
          await endAllSessions(p.id);
          await audit(by, "user.role_changed", "user", p.id, { before: { role: p.role }, after: { role: pa.role } });
        }
        return;
      }
      const id = uid();
      await db.insert("credentials", { id, email: pa.email, hash: hashPassword(randomBytes(24).toString("base64url")), mfa_secret: null, mfa_enabled: false, disabled: false, created_at: nowIso() });
      await db.insert("profiles", { id, email: pa.email, full_name: pa.full_name, phone: pa.phone, role: pa.role, account_type: "individual", whatsapp_opt_in: false, active: true, email_verified_at: null, source: "", created_at: nowIso() });
      const link = await createResetLink(pa.email);
      if (link)
        await sendEmail(
          id,
          pa.email,
          "Your Clear Now Now staff account",
          `Hello ${pa.full_name},\n\nYou have been added to the Clear Now Now portal as ${ROLE_LABEL[pa.role]}.\n\nChoose your password within one hour here:\n${link.url}`,
          { private: true },
        );
      await audit(by, "user.staff_added", "user", id, { after: { email: pa.email, role: pa.role } });
      return;
    }
    case "mfa_reset": {
      await db.update("credentials", { id: pa.user_id }, { mfa_secret: null, mfa_enabled: false });
      await endAllSessions(pa.user_id);
      await audit(by, "user.mfa_reset", "user", pa.user_id);
      return;
    }
    case "roles_save": {
      const before = await getConfig("roles");
      await setConfig("roles", pa.roles, by.id);
      await audit(by, "roles.changed", "app_config", "roles", { before, after: pa.roles });
      return;
    }
    case "profit_share": {
      const before = await getConfig("profit_share");
      const history = [...(before.history ?? [])].filter((h) => h.effective_from !== pa.effective_from);
      // Keep the split that applied before, so earlier months keep their own figures.
      if (!history.length) history.push({ effective_from: "2000-01", tax_pct: before.tax_pct, retain_pct: before.retain_pct, partners: before.partners });
      history.push({ effective_from: pa.effective_from, tax_pct: pa.value.tax_pct, retain_pct: pa.value.retain_pct, partners: pa.value.partners });
      history.sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1));
      const current = history.filter((h) => h.effective_from <= new Date().toISOString().slice(0, 7)).pop() ?? history[0];
      await setConfig("profit_share", { ...before, tax_pct: current.tax_pct, retain_pct: current.retain_pct, partners: current.partners, history }, by.id);
      await audit(by, "profit_share.changed", "app_config", "profit_share", { before: { tax_pct: before.tax_pct, retain_pct: before.retain_pct, partners: before.partners }, after: { ...pa.value, effective_from: pa.effective_from } });
      return;
    }
    case "governance": {
      const before = await getGovernance();
      const next = { ...before, ...pa.value };
      await setConfig("governance", next, by.id);
      await audit(by, "governance.changed", "app_config", "governance", { before, after: next });
      return;
    }
    case "payouts_unfreeze": {
      const g = await getGovernance();
      await setConfig("governance", { ...g, payouts_frozen: false, frozen_note: "" }, by.id);
      await audit(by, "payouts.unfrozen", "app_config", "governance");
      return;
    }
    case "period_reopen": {
      await db.update("periods", { id: pa.period }, { status: "open", closed_by: null, closed_name: "", closed_at: null });
      await audit(by, "period.reopened", "period", pa.period);
      return;
    }
    case "revenue_rule": {
      const before = await getConfig("revenue_rule");
      const next = { basis: pa.basis, confirmed_by_accountant: pa.confirmed_by_accountant, note: pa.note };
      await setConfig("revenue_rule", next, by.id);
      await audit(by, "revenue_rule.changed", "app_config", "revenue_rule", { before, after: next });
      return;
    }
    case "loan": {
      const id = uid();
      await db.insert("liabilities", { id, kind: "other", description: `Loan: ${pa.description}`, amount_ngn: pa.amount_ngn, due_on: pa.due_on, shipment_id: null, payment_id: null, status: "open", paid_at: null, paid_ref: null, created_by: by.id, created_at: nowIso() });
      await audit(by, "loan.approved", "liability", id, { after: pa });
      return;
    }
    case "distribution": {
      const d = await db.get("distributions", { id: pa.distribution_id });
      if (!d || d.status !== "pending") throw new Error("Distribution not waiting for approval.");
      const g = await getGovernance();
      if (g.payouts_frozen) throw new Error("Payouts are frozen. Both founders must unfreeze them first.");
      const { moneyPosition } = await import("./money");
      const mp = await moneyPosition();
      if (d.total_ngn > mp.available + 0.5) throw new Error(`Only ₦${Math.round(mp.available).toLocaleString()} is free to distribute after customer funds and obligations.`);
      await db.update("distributions", { id: d.id }, { status: "approved" });
      await audit(by, "distribution.approved", "distribution", d.id, { after: { total: d.total_ngn, lines: d.lines } });
      return;
    }
  }
}

/** For the users page: may this person be changed by a proposal at all? */
export function ownerGuard(actor: Actor, target: Pick<Profile, "id" | "role" | "email">, role?: Role, opts: { deactivate?: boolean } = {}) {
  if (target.id === actor.id && role) return "You can't change your own role.";
  if (isSuperadminEmail(target.email) && (role !== undefined || opts.deactivate)) return "The superadmin account can't be switched off, demoted or deleted.";
  if ((normRole(target.role) === "owner" || role === "owner") && !isFounder(actor)) return "Only a founder can propose changes to a founder account.";
  return null;
}
