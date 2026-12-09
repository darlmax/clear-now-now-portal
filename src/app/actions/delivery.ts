"use server";
import { createHash, randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { permOrError } from "@/lib/auth";
import { db, nowIso } from "@/lib/db";
import { sendEmail, sendSms } from "@/lib/notify";
import { saveUpload } from "@/lib/storage";
import type { ProofOfDelivery } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 255) => String(fd.get(k) ?? "").trim().slice(0, max);
const hash = (id: string, code: string) => createHash("sha256").update(`${id}:${code}`).digest("hex");
const blank = (): ProofOfDelivery => ({ otp_hash: null, otp_expires_at: null, otp_sent_at: null, otp_tries: 0, verified_at: null, receiver: "", signature_path: null, photo_path: null, note: "", by: null });

/**
 * Proof of delivery (owner's review: "signed delivery proof and OTP"). A one-time code goes to the client
 * by SMS and email when the truck sets off; the driver or staff enters it at handover with the receiver's
 * signature and a photo. The last stage can't complete without it, except by an authorised override.
 */
export async function sendDeliveryCodeAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("stages.complete");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id", 64) });
  if (!s) return { error: "File not found." };
  if (s.pod?.verified_at) return { ok: "Delivery is already confirmed." };
  const client = await db.get("profiles", { id: s.user_id });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const pod: ProofOfDelivery = { ...(s.pod ?? blank()), otp_hash: hash(s.id, code), otp_expires_at: new Date(Date.now() + 48 * 3_600_000).toISOString(), otp_sent_at: nowIso(), otp_tries: 0 };
  await db.update("shipments", { id: s.id }, { pod, updated_at: nowIso() });
  const text = `Clear Now Now: your delivery code for ${s.ref} is ${code}. Give it to our driver only when your ${s.cargo ? "cargo" : "vehicle"} is in front of you and you are happy with it. Valid 48 hours.`;
  const phones = [...new Set([s.phone, client?.phone].filter(Boolean) as string[])];
  for (const p of phones) await sendSms(s.user_id, p, text);
  if (client) await sendEmail(client.id, client.email, `Delivery code for ${s.ref}`, `${text}\n\nNever share it before you have checked the delivery.`, { private: true });
  await audit(a.user, "pod.code_sent", "shipment", s.id, { shipmentId: s.id, after: { to: phones.length ? "sms+email" : "email" } });
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Code sent to the client by SMS and email. It lasts 48 hours." };
}

export async function confirmDeliveryAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("stages.complete");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "shipment_id", 64) });
  if (!s) return { error: "File not found." };
  const pod = s.pod ?? blank();
  if (pod.verified_at) return { ok: "Already confirmed." };
  if (!pod.otp_hash) return { error: "Send the delivery code first." };
  if (pod.otp_expires_at && new Date(pod.otp_expires_at) < new Date()) return { error: "The code has expired. Send a new one." };
  if (pod.otp_tries >= 5) return { error: "Too many wrong codes. Send a new one." };
  const code = str(fd, "code", 6).replace(/\D/g, "");
  if (hash(s.id, code) !== pod.otp_hash) {
    await db.update("shipments", { id: s.id }, { pod: { ...pod, otp_tries: pod.otp_tries + 1 } });
    return { error: "That code is wrong. Ask the receiver to read it again from their SMS or email." };
  }
  const receiver = str(fd, "receiver", 120);
  if (receiver.length < 3) return { error: "Enter the receiver's full name." };
  const sig = str(fd, "signature", 400_000);
  if (!sig.startsWith("data:image/png;base64,") || sig.length < 2000) return { error: "Ask the receiver to sign in the box." };
  const photo = fd.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { error: "Take a photo of the handover." };
  let signature_path: string;
  let photo_path: string;
  try {
    const buf = Buffer.from(sig.split(",")[1], "base64");
    signature_path = (await saveUpload(s.id, new File([buf], "signature.png", { type: "image/png" }))).path;
    photo_path = (await saveUpload(s.id, photo)).path;
  } catch (e) {
    return { error: (e as Error).message };
  }
  const next: ProofOfDelivery = { ...pod, otp_hash: null, verified_at: nowIso(), receiver, signature_path, photo_path, note: str(fd, "note", 500), by: a.user.full_name };
  await db.update("shipments", { id: s.id }, { pod: next, updated_at: nowIso() });
  await audit(a.user, "pod.confirmed", "shipment", s.id, { shipmentId: s.id, after: { receiver, at: next.verified_at } });
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Delivery confirmed with code, signature and photo. You can now complete the last stage." };
}
