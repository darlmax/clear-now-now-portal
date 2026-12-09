import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { audit } from "./audit";
import { BASE_PATH, SITE_URL, staffMfaNeeded } from "./config";
import { syncContent } from "./settings";
import { decryptText } from "./crypto";
import { db, nowIso, uid } from "./db";
import { checkPassword, hashPassword } from "./password";
import { can, isStaff, type Perm } from "./roles";
import { checkTotp } from "./totp";
import type { AccountType, Profile } from "./types";

const COOKIE = "cnn_session";
const SESSION_DAYS = 30;
/** Staff sessions are shorter: 12 hours. */
const STAFF_SESSION_HOURS = 12;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const cookieOpts = (maxAgeSec: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: SITE_URL.startsWith("https://"),
  path: BASE_PATH || "/",
  maxAge: maxAgeSec,
});

export type Me = Profile & { mfa_ok: boolean; mfa_enabled: boolean };

/** The signed-in user, or null. Switched-off accounts are signed out everywhere. */
export const getUser = cache(async (): Promise<Me | null> => {
  await syncContent();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length < 20) return null;
  const s = await db.get("sessions", { id: sha(token) });
  if (!s || new Date(s.expires_at) < new Date()) return null;
  const [p, cred] = await Promise.all([db.get("profiles", { id: s.user_id }), db.get("credentials", { id: s.user_id })]);
  if (!p || !cred || cred.disabled || !p.active) return null;
  return { ...p, mfa_ok: s.mfa_ok, mfa_enabled: cred.mfa_enabled };
});

export async function requireUser(next = "/dashboard", opts: { skipMfa?: boolean } = {}) {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  // Clients who chose to turn on sign-in codes enter one after their password.
  if (!opts.skipMfa && !isStaff(u.role) && u.mfa_enabled && !u.mfa_ok) redirect(`/mfa?next=${encodeURIComponent(next)}`);
  return u;
}

/**
 * Any staff role, with MFA done. Staff who haven't set up their authenticator app are sent
 * to set it up; staff who have, but haven't entered a code this session, are asked for it.
 */
export async function requireStaff(next = "/admin") {
  const u = await requireUser(next);
  if (!isStaff(u.role)) redirect("/dashboard");
  if (staffMfaNeeded(u.mfa_enabled, u.role)) {
    if (!u.mfa_enabled) redirect(`/mfa/setup?next=${encodeURIComponent(next)}`);
    if (!u.mfa_ok) redirect(`/mfa?next=${encodeURIComponent(next)}`);
  }
  return u;
}

/** A staff member holding this permission. Every server action calls this before acting. */
export async function requirePerm(perm: Perm, next = "/admin") {
  const u = await requireStaff(next);
  if (!can(u.role, perm)) redirect("/admin?denied=1");
  return u;
}
/** For server actions that return a message instead of redirecting. */
export async function permOrError(perm: Perm): Promise<{ user: Me } | { error: string }> {
  const u = await requireStaff();
  if (!can(u.role, perm)) return { error: "Your role doesn't allow this. Ask the owner." };
  return { user: u };
}
/** Kept for older pages: any staff member. */
export const requireAdmin = requireStaff;

async function startSession(userId: string, staff: boolean, mfaOk: boolean) {
  const token = randomBytes(32).toString("base64url");
  const seconds = staff ? STAFF_SESSION_HOURS * 3600 : SESSION_DAYS * 86_400;
  await db.insert("sessions", {
    id: sha(token),
    user_id: userId,
    mfa_ok: mfaOk,
    expires_at: new Date(Date.now() + seconds * 1000).toISOString(),
    created_at: nowIso(),
  });
  (await cookies()).set(COOKIE, token, cookieOpts(seconds));
}

/* Brute-force guard: 8 wrong tries per email (or MFA code per user) in 15 minutes. */
const g = globalThis as unknown as { __cnnTries?: Map<string, number[]> };
const tries = (g.__cnnTries ??= new Map());
function tooMany(key: string) {
  const now = Date.now();
  const list = (tries.get(key) ?? []).filter((t: number) => now - t < 15 * 60_000);
  tries.set(key, list);
  return list.length >= 8;
}
const fail = (key: string) => (tries.get(key) ?? tries.set(key, []).get(key)!).push(Date.now());

export async function signIn(email: string, password: string): Promise<{ error?: string; mfa?: boolean; staff?: boolean }> {
  email = email.trim().toLowerCase();
  if (tooMany(email)) return { error: "Too many tries. Wait 15 minutes, or reset your password." };
  const cred = await db.get("credentials", { email });
  if (!cred || !checkPassword(password, cred.hash)) {
    fail(email);
    return { error: "Email or password is wrong." };
  }
  const p = await db.get("profiles", { id: cred.id });
  if (cred.disabled || !p?.active) return { error: "This account has been switched off. Contact Clear Now Now." };
  tries.delete(email);
  const staff = isStaff(p.role);
  await startSession(cred.id, staff, staff ? false : !cred.mfa_enabled);
  if (staff) await audit(p, "auth.sign_in", "user", p.id, { after: { mfa_required: cred.mfa_enabled } });
  return { staff, mfa: staff ? staffMfaNeeded(cred.mfa_enabled, p.role) : !!cred.mfa_enabled };
}

/** Second step for staff: the 6-digit code from their authenticator app. */
export async function verifyMfa(code: string): Promise<{ error?: string }> {
  const token = (await cookies()).get(COOKIE)?.value;
  const u = await getUser();
  if (!u || !token) return { error: "Sign in again." };
  if (tooMany(`mfa:${u.id}`)) return { error: "Too many wrong codes. Wait 15 minutes." };
  const cred = await db.get("credentials", { id: u.id });
  if (!cred?.mfa_secret || !cred.mfa_enabled) return { error: "Set up your authenticator app first." };
  if (!checkTotp(decryptText(cred.mfa_secret), code)) {
    fail(`mfa:${u.id}`);
    await audit(u, "auth.mfa_failed", "user", u.id);
    return { error: "That code is wrong or has expired. Try the newest code." };
  }
  await db.update("sessions", { id: sha(token) }, { mfa_ok: true });
  await audit(u, "auth.mfa_ok", "user", u.id);
  return {};
}

/** Marks the current session MFA-complete after first-time setup. */
export async function markSessionMfa() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await db.update("sessions", { id: sha(token) }, { mfa_ok: true });
}

export async function signUp(p: { email: string; password: string; full_name: string; phone: string; account_type: AccountType; whatsapp_opt_in: boolean }): Promise<{ error?: string; userId?: string }> {
  const email = p.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (p.password.length < 8) return { error: "Use a password of at least 8 characters." };
  if (await db.get("credentials", { email })) return { error: "An account with this email already exists. Sign in instead." };
  const id = uid();
  await db.insert("credentials", { id, email, hash: hashPassword(p.password), mfa_secret: null, mfa_enabled: false, disabled: false, created_at: nowIso() });
  await db.insert("profiles", {
    id,
    email,
    full_name: p.full_name.trim(),
    phone: p.phone.trim(),
    role: "customer",
    account_type: p.account_type,
    whatsapp_opt_in: p.whatsapp_opt_in,
    active: true,
    email_verified_at: null,
    created_at: nowIso(),
  });
  await startSession(id, false, true);
  return { userId: id };
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.remove("sessions", { id: sha(token) });
  store.set(COOKIE, "", { ...cookieOpts(0) });
}

/** Ends every session of a user (role change, access switched off, password reset). */
export async function endAllSessions(userId: string) {
  await db.remove("sessions", { user_id: userId });
}

export async function changePassword(userId: string, current: string, next: string): Promise<{ error?: string }> {
  const cred = await db.get("credentials", { id: userId });
  if (!cred || !checkPassword(current, cred.hash)) return { error: "Your current password is wrong." };
  if (next.length < 8) return { error: "Use a new password of at least 8 characters." };
  await db.update("credentials", { id: userId }, { hash: hashPassword(next) });
  return {};
}

async function makeToken(userId: string, kind: "reset" | "verify_email", hours: number) {
  const token = randomBytes(32).toString("base64url");
  await db.insert("auth_tokens", { id: sha(token), user_id: userId, kind, expires_at: new Date(Date.now() + hours * 3_600_000).toISOString(), created_at: nowIso() });
  return token;
}

/** Creates a one-hour reset link. Returns null if no such account (the page doesn't say which). */
export async function createResetLink(email: string): Promise<{ userId: string; url: string } | null> {
  const cred = await db.get("credentials", { email: email.trim().toLowerCase() });
  if (!cred || cred.disabled) return null;
  return { userId: cred.id, url: `${SITE_URL}/reset?token=${await makeToken(cred.id, "reset", 1)}` };
}

export async function createVerifyLink(userId: string) {
  return `${SITE_URL}/verify?token=${await makeToken(userId, "verify_email", 72)}`;
}

export async function verifyEmailToken(token: string): Promise<boolean> {
  const t = await db.get("auth_tokens", { id: sha(token) });
  if (!t || t.kind !== "verify_email" || new Date(t.expires_at) < new Date()) return false;
  await db.update("profiles", { id: t.user_id }, { email_verified_at: nowIso() });
  await db.remove("auth_tokens", { id: t.id });
  return true;
}

export async function resetPassword(token: string, password: string): Promise<{ error?: string; staff?: boolean }> {
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  const t = await db.get("auth_tokens", { id: sha(token) });
  if (!t || t.kind !== "reset" || new Date(t.expires_at) < new Date()) return { error: "This link has expired. Ask for a new one." };
  await db.update("credentials", { id: t.user_id }, { hash: hashPassword(password) });
  await db.remove("auth_tokens", { id: t.id });
  await endAllSessions(t.user_id);
  const p = await db.get("profiles", { id: t.user_id });
  const staff = isStaff(p?.role);
  await startSession(t.user_id, staff, !staff);
  if (p) await audit(p, "auth.password_reset", "user", p.id);
  return { staff };
}

/** For route handlers (CSV exports, files): the staff member if they hold the permission and passed MFA, else null. */
export async function staffForRoute(perm: Perm): Promise<Me | null> {
  const u = await getUser();
  if (!u || !can(u.role, perm)) return null;
  if (staffMfaNeeded(u.mfa_enabled, u.role) && !u.mfa_ok) return null;
  return u;
}
