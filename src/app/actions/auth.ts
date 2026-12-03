"use server";
import { redirect } from "next/navigation";
import { signIn, signOut, signUp } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
};

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const r = await signIn(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (r.error) return { error: r.error };
  redirect(safeNext(fd.get("next")));
}

export async function signupAction(_: FormState, fd: FormData): Promise<FormState> {
  const full_name = String(fd.get("full_name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  if (!full_name) return { error: "Enter your full name as it appears on your ID." };
  if (!/^\+?\d[\d\s-]{9,}$/.test(phone)) return { error: "Enter a phone number we can send SMS and WhatsApp updates to." };
  const r = await signUp({ email: String(fd.get("email") ?? ""), password: String(fd.get("password") ?? ""), full_name, phone });
  if (r.error) return { error: r.error };
  if (r.confirm) return { ok: "Check your email to confirm your account, then sign in." };
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await signOut();
  redirect("/");
}
