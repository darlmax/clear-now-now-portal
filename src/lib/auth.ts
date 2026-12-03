import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { DEMO_MODE } from "./config";
import { db, nowIso, readStore, uid, writeStore } from "./db";
import { checkPassword, hashPassword } from "./password";
import { supabaseServer } from "./supabase-server";
import type { Profile } from "./types";

const DEMO_COOKIE = "cnn_demo_session";
const secret = () => process.env.DEMO_SESSION_SECRET || "clear-now-now-demo";
const sign = (id: string) => `${id}.${createHmac("sha256", secret()).update(id).digest("base64url")}`;
const unsign = (v: string | undefined) => {
  if (!v) return null;
  const id = v.slice(0, v.lastIndexOf("."));
  return id && sign(id) === v ? id : null;
};

export const getUser = cache(async (): Promise<Profile | null> => {
  let id: string | null = null;
  if (DEMO_MODE) {
    id = unsign((await cookies()).get(DEMO_COOKIE)?.value);
  } else {
    const { data } = await (await supabaseServer()).auth.getUser();
    id = data.user?.id ?? null;
  }
  return id ? db.get("profiles", { id }) : null;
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

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  email = email.trim().toLowerCase();
  if (DEMO_MODE) {
    const user = (readStore().users ?? []).find((u) => u.email === email);
    if (!user || !checkPassword(password, user.hash)) return { error: "Email or password is wrong." };
    (await cookies()).set(DEMO_COOKIE, sign(user.id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return {};
  }
  const { error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
  return error ? { error: error.message } : {};
}

export async function signUp(p: { email: string; password: string; full_name: string; phone: string }): Promise<{ error?: string; confirm?: boolean }> {
  const email = p.email.trim().toLowerCase();
  if (p.password.length < 8) return { error: "Use a password of at least 8 characters." };
  if (DEMO_MODE) {
    const s = readStore();
    if ((s.users ?? []).some((u) => u.email === email)) return { error: "An account with this email already exists. Sign in instead." };
    const id = uid();
    s.users = [...(s.users ?? []), { id, email, hash: hashPassword(p.password) }];
    s.profiles.push({ id, email, full_name: p.full_name.trim(), phone: p.phone.trim(), role: "customer", created_at: nowIso() });
    writeStore(s);
    (await cookies()).set(DEMO_COOKIE, sign(id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return {};
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signUp({
    email,
    password: p.password,
    options: { data: { full_name: p.full_name.trim(), phone: p.phone.trim() } },
  });
  if (error) return { error: error.message };
  // The profile row is created by the on_auth_user_created trigger (see supabase/migrations).
  return { confirm: !data.session };
}

export async function signOut() {
  if (DEMO_MODE) (await cookies()).delete(DEMO_COOKIE);
  else await (await supabaseServer()).auth.signOut();
}
