"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { getUser, permOrError } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { notifyStaff, sendEmail } from "@/lib/notify";
import { randomRef } from "@/lib/portal";
import type { CargoEnquiry } from "@/lib/types";

type R = { error?: string; ok?: string; ref?: string } | undefined;
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => Math.max(0, Number(fd.get(k)) || 0);

/**
 * Container and commercial cargo: no instant price. General cargo never uses the car duty
 * formula: the licensed agent classifies it (HS code), checks permits and prices it by hand.
 */
export async function cargoEnquiryAction(_: R, fd: FormData): Promise<R> {
  const user = await getUser();
  const name = str(fd, "name", 190) || user?.full_name || "";
  const email = (str(fd, "email", 190) || user?.email || "").toLowerCase();
  const phone = str(fd, "phone", 40) || user?.phone || "";
  const commodity = str(fd, "commodity");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 7) return { error: "Enter your name, email and phone so we can reply." };
  if (commodity.length < 5) return { error: "Describe the goods." };
  const container = (["20ft", "40ft", "shared"] as const).find((c) => c === fd.get("container")) ?? "20ft";
  const service = fd.get("service") === "ship_and_clear" ? "ship_and_clear" : "clear_only";
  const e: CargoEnquiry = {
    id: uid(),
    ref: randomRef("CNN-C-"),
    user_id: user?.id ?? null,
    name,
    email,
    phone,
    service,
    container,
    commodity,
    hs_code: str(fd, "hs_code", 20),
    weight_kg: num(fd, "weight_kg"),
    volume_cbm: num(fd, "volume_cbm"),
    value_usd: num(fd, "value_usd"),
    origin: str(fd, "origin", 120),
    permits: str(fd, "permits"),
    notes: str(fd, "notes"),
    status: "new",
    staff_note: "",
    quoted_ngn: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  await db.insert("cargo_enquiries", e);
  await notifyStaff(`Cargo enquiry ${e.ref}`, `${name}: ${container} ${service === "clear_only" ? "clearing" : "shipping and clearing"}, ${commodity.slice(0, 200)}`, "/admin/cargo", "cargo.manage");
  await sendEmail(user?.id ?? null, email, `We received your cargo enquiry ${e.ref}`, `Hello ${name},\n\nThanks for your enquiry (${e.ref}). Our licensed agent will review the goods, HS classification and any permits, and reply with a written quote. Container cargo is always priced by hand, not by the car calculator.\n\nClear Now Now`);
  return { ok: "Received. Our licensed agent will review it and reply by email.", ref: e.ref };
}

export async function updateCargoAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("cargo.manage");
  if ("error" in a) return a;
  const e = await db.get("cargo_enquiries", { id: str(fd, "id") });
  if (!e) return { error: "Not found." };
  const status = (["new", "reviewing", "quoted", "closed"] as const).find((s) => s === fd.get("status")) ?? e.status;
  const quoted = str(fd, "quoted_ngn") ? Math.round(Number(fd.get("quoted_ngn"))) : null;
  const patch = { status, staff_note: str(fd, "staff_note"), hs_code: str(fd, "hs_code", 20) || e.hs_code, quoted_ngn: quoted, updated_at: nowIso() };
  await db.update("cargo_enquiries", { id: e.id }, patch);
  await audit(a.user, "cargo.updated", "cargo_enquiry", e.id, { before: { status: e.status, quoted_ngn: e.quoted_ngn }, after: { status, quoted_ngn: quoted } });
  revalidatePath("/admin/cargo");
  return { ok: "Saved." };
}
