import { db, nowIso, readStore, uid, writeStore } from "./db";
import { checkPassword, hashPassword } from "./password";
import { redirect } from "./router";
import type { Profile } from "@/lib/types";

const SESSION = "cnn_demo_session";

export async function getUser(): Promise<Profile | null> {
  const id = localStorage.getItem(SESSION);
  return id ? db.get("profiles", { id }) : null;
}
export function getUserSync(): Profile | null {
  const id = localStorage.getItem(SESSION);
  return id ? (readStore().profiles.find((p) => p.id === id) ?? null) : null;
}

export async function requireUser(next = "/dashboard") {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u!;
}

export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (u.role !== "admin") redirect("/dashboard");
  return u;
}

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  email = email.trim().toLowerCase();
  const user = (readStore().users ?? []).find((u) => u.email === email);
  if (!user || !checkPassword(password, user.hash)) return { error: "Email or password is wrong." };
  localStorage.setItem(SESSION, user.id);
  return {};
}

export async function signUp(p: { email: string; password: string; full_name: string; phone: string }): Promise<{ error?: string; confirm?: boolean }> {
  const email = p.email.trim().toLowerCase();
  if (p.password.length < 8) return { error: "Use a password of at least 8 characters." };
  const s = readStore();
  if ((s.users ?? []).some((u) => u.email === email)) return { error: "An account with this email already exists. Sign in instead." };
  const id = uid();
  s.users = [...(s.users ?? []), { id, email, hash: hashPassword(p.password) }];
  s.profiles.push({ id, email, full_name: p.full_name.trim(), phone: p.phone.trim(), role: "customer", created_at: nowIso() });
  writeStore(s);
  localStorage.setItem(SESSION, id);
  return {};
}

export async function signOut() {
  localStorage.removeItem(SESSION);
}
