import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { BASE_PATH, SITE_URL } from "./config";
import { db, nowIso, uid } from "./db";
import { checkPassword, hashPassword } from "./password";
import type { Profile } from "./types";

const COOKIE = "cnn_session";
const SESSION_DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const cookieOpts = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: SITE_URL.startsWith("https://"),
  path: BASE_PATH || "/",
  maxAge: 60 * 60 * 24 * SESSION_DAYS,
};

export const getUser = cache(async (): Promise<Profile | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length < 20) return null;
  const s = await db.get("sessions", { id: sha(token) });
  if (!s || new Date(s.expires_at) < new Date()) return null;
  return db.get("profiles", { id: s.user_id });
});

export async function requireUser(next = "/dashboard") {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (u.role !== "admin") redirect("/dashboard");
  return u;
}

async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.insert("sessions", {
    id: sha(token),
    user_id: userId,
    expires_at: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
    created_at: nowIso(),
  });
  (await cookies()).set(COOKIE, token, cookieOpts);
}

/* Simple brute-force guard: 8 wrong tries per email in 15 minutes. */
const g = globalThis as unknown as { __cnnTries?: Map<string, number[]> };
const tries = (g.__cnnTries ??= new Map());
function tooMany(email: string) {
  const now = Date.now();
  const list = (tries.get(email) ?? []).filter((t: number) => now - t < 15 * 60_000);
  tries.set(email, list);
  return list.length >= 8;
}

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  email = email.trim().toLowerCase();
  if (tooMany(email)) return { error: "Too many tries. Wait 15 minutes, or reset your password." };
  const cred = await db.get("credentials", { email });
  if (!cred || !checkPassword(password, cred.hash)) {
    tries.get(email)!.push(Date.now());
    return { error: "Email or password is wrong." };
  }
  tries.delete(email);
  await startSession(cred.id);
  return {};
}

export async function signUp(p: { email: string; password: string; full_name: string; phone: string }): Promise<{ error?: string }> {
  const email = p.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (p.password.length < 8) return { error: "Use a password of at least 8 characters." };
  if (await db.get("credentials", { email })) return { error: "An account with this email already exists. Sign in instead." };
  const id = uid();
  await db.insert("credentials", { id, email, hash: hashPassword(p.password), created_at: nowIso() });
  await db.insert("profiles", { id, email, full_name: p.full_name.trim(), phone: p.phone.trim(), role: "customer", created_at: nowIso() });
  await startSession(id);
  return {};
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.remove("sessions", { id: sha(token) });
  store.set(COOKIE, "", { ...cookieOpts, maxAge: 0 });
}

export async function changePassword(userId: string, current: string, next: string): Promise<{ error?: string }> {
  const cred = await db.get("credentials", { id: userId });
  if (!cred || !checkPassword(current, cred.hash)) return { error: "Your current password is wrong." };
  if (next.length < 8) return { error: "Use a new password of at least 8 characters." };
  await db.update("credentials", { id: userId }, { hash: hashPassword(next) });
  return {};
}

/** Creates a one-hour reset link. Returns null if no such account (the page doesn't say which). */
export async function createResetLink(email: string): Promise<{ userId: string; url: string } | null> {
  const cred = await db.get("credentials", { email: email.trim().toLowerCase() });
  if (!cred) return null;
  const token = randomBytes(32).toString("base64url");
  await db.insert("auth_tokens", { id: sha(token), user_id: cred.id, kind: "reset", expires_at: new Date(Date.now() + 3_600_000).toISOString(), created_at: nowIso() });
  return { userId: cred.id, url: `${SITE_URL}/reset?token=${token}` };
}

export async function resetPassword(token: string, password: string): Promise<{ error?: string }> {
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  const t = await db.get("auth_tokens", { id: sha(token) });
  if (!t || t.kind !== "reset" || new Date(t.expires_at) < new Date()) return { error: "This link has expired. Ask for a new one." };
  await db.update("credentials", { id: t.user_id }, { hash: hashPassword(password) });
  await db.remove("auth_tokens", { id: t.id });
  await db.remove("sessions", { user_id: t.user_id });
  await startSession(t.user_id);
  return {};
}
