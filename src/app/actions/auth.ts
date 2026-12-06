"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changePassword, createResetLink, requireUser, resetPassword, signIn, signOut, signUp } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notify";

export type FormState = { error?: string; ok?: string } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
};
const PHONE = /^\+?\d[\d\s-]{9,}$/;

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const r = await signIn(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (r.error) return { error: r.error };
  redirect(safeNext(fd.get("next")));
}

export async function signupAction(_: FormState, fd: FormData): Promise<FormState> {
  const full_name = String(fd.get("full_name") ?? "").trim().slice(0, 120);
  const phone = String(fd.get("phone") ?? "").trim().slice(0, 30);
  if (!full_name) return { error: "Enter your full name as it appears on your ID." };
  if (!PHONE.test(phone)) return { error: "Enter a phone number we can send SMS and WhatsApp updates to." };
  const r = await signUp({ email: String(fd.get("email") ?? ""), password: String(fd.get("password") ?? ""), full_name, phone });
  if (r.error) return { error: r.error };
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await signOut();
  redirect("/");
}

export async function forgotAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Enter your email." };
  const link = await createResetLink(email);
  if (link)
    await sendEmail(
      link.userId,
      email,
      "Reset your Clear Now Now password",
      `Someone asked to reset the password for this email on Clear Now Now.\n\nTo choose a new password, open this link within one hour:\n${link.url}\n\nIf it wasn't you, ignore this email. Your password stays the same.`,
      { private: true },
    );
  return { ok: "If that email has an account, we've sent a link to reset the password. Check your inbox and spam folder." };
}

export async function resetAction(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const r = await resetPassword(String(fd.get("token") ?? ""), password);
  if (r.error) return { error: r.error };
  redirect("/dashboard");
}

export async function profileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/account");
  const full_name = String(fd.get("full_name") ?? "").trim().slice(0, 120);
  const phone = String(fd.get("phone") ?? "").trim().slice(0, 30);
  if (!full_name) return { error: "Enter your full name." };
  if (!PHONE.test(phone)) return { error: "Enter a valid phone number." };
  await db.update("profiles", { id: user.id }, { full_name, phone });
  revalidatePath("/account");
  return { ok: "Saved." };
}

export async function passwordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/account");
  const next = String(fd.get("new_password") ?? "");
  if (next !== String(fd.get("confirm") ?? "")) return { error: "The two new passwords don't match." };
  const r = await changePassword(user.id, String(fd.get("current_password") ?? ""), next);
  return r.error ? { error: r.error } : { ok: "Password changed." };
}
