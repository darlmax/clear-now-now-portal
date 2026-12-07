"use server";
import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { createResetLink, endAllSessions, markSessionMfa, permOrError, requireUser, verifyMfa } from "@/lib/auth";
import { decryptText, encryptText } from "@/lib/crypto";
import { db, nowIso, uid } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { sendEmail } from "@/lib/notify";
import { isStaff, normRole, ROLE_LABEL, staffRoles } from "@/lib/roles";
import { checkTotp, newSecret, otpauthUrl } from "@/lib/totp";
import { randomBytes } from "node:crypto";
import type { Role } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/admin");

/** Change a person's role. Owner only; every change is logged and their sessions end. */
export async function setRoleAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  const role = str(fd, "role") as Role;
  if (id === a.user.id) return { error: "You can't change your own role." };
  if (role !== "customer" && !staffRoles().includes(role)) return { error: "Choose a role." };
  const p = await db.get("profiles", { id });
  if (!p) return { error: "User not found." };
  if ((role === "owner" || normRole(p.role) === "owner") && normRole(a.user.role) !== "owner") return { error: "Only an owner can give or take away the Owner role." };
  if (p.role === role) return { ok: "No change." };
  await db.update("profiles", { id }, { role });
  await endAllSessions(id);
  await audit(a.user, "user.role_changed", "user", id, { before: { role: p.role }, after: { role }, reason: str(fd, "reason") || null });
  revalidatePath("/admin/users");
  return { ok: `${p.full_name} is now ${ROLE_LABEL[role]}. They must sign in again${isStaff(role) ? " and set up MFA" : ""}.` };
}

/** Switch a departing person's access off (history stays), or back on. */
export async function setActiveAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  const active = fd.get("active") === "1";
  if (id === a.user.id) return { error: "You can't switch off your own access." };
  const p = await db.get("profiles", { id });
  if (!p) return { error: "User not found." };
  await db.update("profiles", { id }, { active });
  await db.update("credentials", { id }, { disabled: !active });
  if (!active) await endAllSessions(id);
  await audit(a.user, active ? "user.reactivated" : "user.deactivated", "user", id, { before: { active: p.active }, after: { active }, reason: str(fd, "reason") || null });
  revalidatePath("/admin/users");
  return { ok: active ? `${p.full_name} can sign in again.` : `${p.full_name}'s access is off and all their sessions ended.` };
}

/** Add a staff member: creates the account and emails them a link to choose a password. */
export async function addStaffAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const email = str(fd, "email").toLowerCase();
  const full_name = str(fd, "full_name", 120);
  const role = str(fd, "role") as Role;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  if (!full_name) return { error: "Enter their name." };
  if (!staffRoles().includes(role)) return { error: "Choose a role." };
  if (role === "owner" && normRole(a.user.role) !== "owner") return { error: "Only an owner can add another owner." };
  const existing = await db.get("credentials", { email });
  if (existing) {
    const p = await db.get("profiles", { id: existing.id });
    if (p && normRole(p.role) === "owner" && normRole(a.user.role) !== "owner") return { error: "Only an owner can change another owner's role." };
    if (p && p.role !== role) {
      await db.update("profiles", { id: p.id }, { role, active: true });
      await db.update("credentials", { id: p.id }, { disabled: false });
      await endAllSessions(p.id);
      await audit(a.user, "user.role_changed", "user", p.id, { before: { role: p.role }, after: { role } });
    }
    revalidatePath("/admin/users");
    return { ok: `${email} already had an account; it is now ${ROLE_LABEL[role]}.` };
  }
  const id = uid();
  await db.insert("credentials", { id, email, hash: hashPassword(randomBytes(24).toString("base64url")), mfa_secret: null, mfa_enabled: false, disabled: false, created_at: nowIso() });
  await db.insert("profiles", { id, email, full_name, phone: str(fd, "phone", 30), role, account_type: "individual", whatsapp_opt_in: false, active: true, email_verified_at: null, created_at: nowIso() });
  const link = await createResetLink(email);
  if (link)
    await sendEmail(
      id,
      email,
      "Your Clear Now Now staff account",
      `Hello ${full_name},\n\n${a.user.full_name} added you to the Clear Now Now portal as ${ROLE_LABEL[role]}.\n\nChoose your password within one hour here:\n${link.url}\n\nAfter that you'll set up an authenticator app (Google Authenticator, Microsoft Authenticator or Authy) for sign-in codes.`,
      { private: true },
    );
  await audit(a.user, "user.staff_added", "user", id, { after: { email, role } });
  revalidatePath("/admin/users");
  return { ok: `Added. ${email} has been emailed a link to set a password (valid one hour).` };
}

/** Lost phone: the owner clears someone's authenticator so they set it up again at next sign-in. */
export async function resetMfaAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  if (id === a.user.id) return { error: "Ask another owner to reset your own MFA." };
  await db.update("credentials", { id }, { mfa_secret: null, mfa_enabled: false });
  await endAllSessions(id);
  await audit(a.user, "user.mfa_reset", "user", id, { reason: str(fd, "reason") || null });
  revalidatePath("/admin/users");
  return { ok: "MFA reset. They'll set it up again when they next sign in." };
}

/* ---------------- The signed-in staff member's own MFA ---------------- */

/** Starts setup: a new secret (stored encrypted) and the QR code to scan. */
export async function startMfaSetup(): Promise<{ qr?: string; secret?: string; error?: string }> {
  const u = await requireUser("/mfa/setup");
  if (!isStaff(u.role)) return { error: "Only staff accounts use authenticator codes." };
  const cred = await db.get("credentials", { id: u.id });
  if (cred?.mfa_enabled) return { error: "Already set up." };
  let secret = cred?.mfa_secret ? decryptText(cred.mfa_secret) : "";
  if (!secret) {
    secret = newSecret();
    await db.update("credentials", { id: u.id }, { mfa_secret: encryptText(secret) });
  }
  const qr = await QRCode.toDataURL(otpauthUrl(secret, u.email), { margin: 1, width: 220 });
  return { qr, secret };
}

export async function confirmMfaSetup(_: R, fd: FormData): Promise<R> {
  const u = await requireUser("/mfa/setup");
  const cred = await db.get("credentials", { id: u.id });
  if (!cred?.mfa_secret) return { error: "Start again: reload this page." };
  if (!checkTotp(decryptText(cred.mfa_secret), str(fd, "code", 10))) return { error: "That code doesn't match. Check the time on your phone and use the newest code." };
  await db.update("credentials", { id: u.id }, { mfa_enabled: true });
  await markSessionMfa();
  await audit(u, "user.mfa_enabled", "user", u.id);
  redirect(safeNext(str(fd, "next")));
}

export async function mfaCodeAction(_: R, fd: FormData): Promise<R> {
  const r = await verifyMfa(str(fd, "code", 10));
  if (r.error) return r;
  redirect(safeNext(str(fd, "next")));
}
