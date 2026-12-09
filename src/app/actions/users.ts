"use server";
import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { markSessionMfa, permOrError, requireUser, verifyMfa } from "@/lib/auth";
import { ownerGuard, requestProtected } from "@/lib/protected";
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

/** Change a person's role. A proposal: both founders must approve before it applies. */
export async function setRoleAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  const role = str(fd, "role") as Role;
  if (id === a.user.id) return { error: "You can't change your own role." };
  if (role !== "customer" && !staffRoles().includes(role)) return { error: "Choose a role." };
  const p = await db.get("profiles", { id });
  if (!p) return { error: "User not found." };
  const guard = ownerGuard(a.user, p, role);
  if (guard) return { error: guard };
  if (p.role === role) return { ok: "No change." };
  const r = await requestProtected(a.user, { action: "role_set", user_id: id, role }, `Change ${p.full_name} from ${ROLE_LABEL[p.role]} to ${ROLE_LABEL[role]}`, str(fd, "reason"));
  revalidatePath("/admin/users");
  return r;
}

/** Switch a departing person's access off (history stays), or back on. Both founders approve. */
export async function setActiveAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  const active = fd.get("active") === "1";
  if (id === a.user.id) return { error: "You can't switch off your own access." };
  const p = await db.get("profiles", { id });
  if (!p) return { error: "User not found." };
  const guard = ownerGuard(a.user, p, undefined, { deactivate: !active });
  if (guard) return { error: guard };
  const r = await requestProtected(a.user, { action: "user_active", user_id: id, active }, `${active ? "Switch on" : "Switch off"} ${p.full_name}'s access`, str(fd, "reason"));
  revalidatePath("/admin/users");
  return r;
}

/** Add a staff member: both founders approve, then the account is created and they are emailed a link. */
export async function addStaffAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const email = str(fd, "email").toLowerCase();
  const full_name = str(fd, "full_name", 120);
  const role = str(fd, "role") as Role;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  if (!full_name) return { error: "Enter their name." };
  if (!staffRoles().includes(role)) return { error: "Choose a role." };
  if (role === "owner" && normRole(a.user.role) !== "owner") return { error: "Only a founder can propose another founder." };
  const existing = await db.get("credentials", { email });
  if (existing) {
    const p = await db.get("profiles", { id: existing.id });
    if (p && normRole(p.role) === "owner" && normRole(a.user.role) !== "owner") return { error: "Only a founder can propose changes to a founder account." };
  }
  const r = await requestProtected(a.user, { action: "staff_add", email, full_name, phone: str(fd, "phone", 30), role }, `Add ${full_name} (${email}) as ${ROLE_LABEL[role]}`, str(fd, "reason"));
  revalidatePath("/admin/users");
  return r;
}

/** Lost phone: clears someone's authenticator so they set it up again. Both founders approve. */
export async function resetMfaAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  const id = str(fd, "user_id");
  if (id === a.user.id) return { error: "Ask the other founder to reset your own authenticator." };
  const p = await db.get("profiles", { id });
  if (!p) return { error: "User not found." };
  const guard = ownerGuard(a.user, p);
  if (guard) return { error: guard };
  const r = await requestProtected(a.user, { action: "mfa_reset", user_id: id }, `Reset ${p.full_name}'s authenticator`, str(fd, "reason"));
  revalidatePath("/admin/users");
  return r;
}

/* ---------------- The signed-in staff member's own MFA ---------------- */

/** Starts setup: a new secret (stored encrypted) and the QR code to scan. */
export async function startMfaSetup(): Promise<{ qr?: string; secret?: string; error?: string }> {
  const u = await requireUser("/mfa/setup", { skipMfa: true });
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
  const u = await requireUser("/mfa/setup", { skipMfa: true });
  const cred = await db.get("credentials", { id: u.id });
  if (!cred?.mfa_secret) return { error: "Start again: reload this page." };
  if (!checkTotp(decryptText(cred.mfa_secret), str(fd, "code", 10))) return { error: "That code doesn't match. Check the time on your phone and use the newest code." };
  await db.update("credentials", { id: u.id }, { mfa_enabled: true });
  await markSessionMfa();
  await audit(u, "user.mfa_enabled", "user", u.id);
  redirect(safeNext(str(fd, "next")));
}

/** A client turns their own sign-in codes off (needs a current code). Staff can't: an owner resets theirs. */
export async function disableMyMfaAction(_: R, fd: FormData): Promise<R> {
  const u = await requireUser("/account");
  if (isStaff(u.role)) return { error: "Staff sign-in codes are reset by a founder." };
  const cred = await db.get("credentials", { id: u.id });
  if (!cred?.mfa_enabled || !cred.mfa_secret) return { ok: "Sign-in codes are already off." };
  if (!checkTotp(decryptText(cred.mfa_secret), str(fd, "code", 10))) return { error: "That code doesn't match." };
  await db.update("credentials", { id: u.id }, { mfa_enabled: false, mfa_secret: null });
  await audit(u, "user.mfa_disabled", "user", u.id);
  return { ok: "Sign-in codes are off. You'll sign in with your password only." };
}

export async function mfaCodeAction(_: R, fd: FormData): Promise<R> {
  const r = await verifyMfa(str(fd, "code", 10));
  if (r.error) return r;
  redirect(safeNext(str(fd, "next")));
}
