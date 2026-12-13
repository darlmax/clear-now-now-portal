"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { redirect } from "next/navigation";
import { requestApproval } from "@/lib/approvals";
import { getUser, permOrError, requireUser } from "@/lib/auth";
import { buildCargoQuote, cargoVehicle, CARGO_SERVICES, CONTAINER_LABEL, type DraftLine } from "@/lib/cargo";
import { AGREEMENT_VERSION } from "@/lib/config";
import { shipmentDefaults, stageEvent } from "@/lib/factory";
import { weDeliver } from "@/lib/stages";
import { db, nowIso, uid } from "@/lib/db";
import { notifyStaff, sendEmail } from "@/lib/notify";
import { nextShipmentRef, randomRef } from "@/lib/portal";
import type { CargoDetails, CargoEnquiry, PayStage, Service } from "@/lib/types";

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

/* ---------------- Quote to booking for containers ---------------- */

/** The licensed agent prices an enquiry line by line. A second person approves before the client sees it. */
export async function priceCargoAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("cargo.manage");
  if ("error" in a) return a;
  const e = await db.get("cargo_enquiries", { id: str(fd, "id") });
  if (!e) return { error: "Enquiry not found." };
  if (e.shipment_id) return { error: "This enquiry is already booked." };
  const service = (CARGO_SERVICES.map((x) => x.key) as string[]).includes(str(fd, "service")) ? (str(fd, "service") as Service) : "clear_deliver";
  if (service === "full" && e.service === "clear_only") return { error: "The client asked for clearing only. Change the service, or ask them first." };
  const lines: DraftLine[] = [];
  for (let i = 0; i < 10; i++) {
    const label = str(fd, `l${i}_label`, 120);
    const ngnAmt = Math.round(Number(str(fd, `l${i}_ngn`, 20).replace(/[₦,\s]/g, "")) || 0);
    if (!ngnAmt) continue;
    if (!label || !(ngnAmt > 0)) return { error: `Line ${i + 1}: give a name and an amount above zero.` };
    const pay = Math.min(4, Math.max(1, Number(str(fd, `l${i}_pay`, 1)) || 1)) as PayStage;
    lines.push({ label, payee: "third_party", ngn: ngnAmt, pay, detail: str(fd, `l${i}_detail`, 200) || undefined });
  }
  const fee = Math.round(Number(str(fd, "fee", 20).replace(/[₦,\s]/g, "")) || 0);
  if (!lines.length) return { error: "Add at least one cost line (duty, terminal, shipping line, haulage...)." };
  if (!(fee > 0)) return { error: "Enter our service fee." };
  const up = fd.get("fee_upfront") ? Math.round(Number(str(fd, "fee_upfront", 20)) || 0) : Math.round(fee / 2);
  const days = Math.min(30, Math.max(1, Number(str(fd, "valid_days", 3)) || 7));
  const q = buildCargoQuote(e, service, lines, fee, up, days, e.user_id);
  await db.insert("quotes", q);
  await db.update("cargo_enquiries", { id: e.id }, { status: "reviewing", hs_code: str(fd, "hs_code", 20) || e.hs_code, updated_at: nowIso() });
  await requestApproval(a.user, {
    kind: "cargo_quote",
    summary: `Container quote ${q.ref} for ${e.ref} (${e.name}): ${CONTAINER_LABEL[e.container]}, ₦${Math.round(q.total_ngn).toLocaleString()}`,
    payload: { enquiry_id: e.id, quote_id: q.id, lines: q.lines },
    amount: q.total_ngn,
    reason: str(fd, "reason") || "Priced by the licensed agent",
  });
  revalidatePath("/admin/cargo");
  return { ok: `Quote ${q.ref} saved. A second person approves it in Approvals, then the client is emailed a link to accept it.` };
}

/** The client accepts a container quote: this opens a file that runs like any other. */
export async function bookCargoAction(_: R, fd: FormData): Promise<R> {
  const ref = str(fd, "ref", 32);
  const user = await requireUser(`/cargo/quote/${ref}`);
  const q = await db.get("quotes", { ref });
  if (!q || !q.cargo_enquiry_id) return { error: "Quote not found." };
  const e = await db.get("cargo_enquiries", { id: q.cargo_enquiry_id });
  if (!e || e.quote_id !== q.id) return { error: "This quote hasn't been approved yet." };
  if (e.user_id ? e.user_id !== user.id : e.email.toLowerCase() !== user.email.toLowerCase()) return { error: "This quote belongs to another account. Sign in with the email you used for the enquiry." };
  if (new Date(q.expires_at) < new Date()) return { error: "This quote has expired. Reply to our email and we will re-price it." };
  const existing = await db.get("shipments", { quote_id: q.id });
  if (existing) redirect(`/shipments/${existing.id}`);
  const service = q.input.service;
  const consignee = str(fd, "consignee_name", 190);
  const address = str(fd, "delivery_address", 250);
  if (!consignee) return { error: "Enter the importer's name exactly as on the bill of lading." };
  if (weDeliver(service) && address.length < 8) return { error: "Enter the full delivery address." };
  if (fd.get("agree_version") !== AGREEMENT_VERSION || !fd.get("agree")) return { error: "Please read and accept the agreement." };
  const id = uid();
  const now = nowIso();
  const shipRef = await nextShipmentRef();
  const cargo: CargoDetails = {
    container: e.container,
    commodity: e.commodity,
    hs_code: e.hs_code,
    weight_kg: e.weight_kg,
    volume_cbm: e.volume_cbm,
    value_usd: e.value_usd,
    origin: e.origin,
    permits: e.permits,
    container_no: "",
    seal_no: "",
    enquiry_ref: e.ref,
  };
  await db.update("quotes", { id: q.id }, { user_id: user.id });
  await db.insert("shipments", {
    ...shipmentDefaults(),
    id,
    ref: shipRef,
    user_id: user.id,
    quote_id: q.id,
    service,
    method: "container",
    vehicle: cargoVehicle(e),
    cargo,
    consignee_name: consignee,
    phone: str(fd, "phone", 40) || user.phone,
    pickup_zip: "",
    delivery_address: weDeliver(service) ? address : "Released to you at the port",
    bl_number: str(fd, "bl_number", 80) || null,
    agreement_version: AGREEMENT_VERSION,
    agreed_at: now,
    created_at: now,
    updated_at: now,
  });
  await db.insert("stage_events", stageEvent({ id: uid(), shipment_id: id, stage: 1, kind: "completed", note: `Booked from container quote ${q.ref}. Agreement ${AGREEMENT_VERSION} accepted. Please upload the cargo documents.`, proof_path: `quote/${q.ref}`, proof_name: `Quote ${q.ref}`, created_by: user.id, actor_name: user.full_name, created_at: now }));
  await db.update("cargo_enquiries", { id: e.id }, { status: "closed", shipment_id: id, user_id: user.id, updated_at: now });
  await audit(user, "shipment.booked", "shipment", id, { shipmentId: id, after: { ref: shipRef, quote: q.ref, total: q.total_ngn, cargo: e.ref } });
  await notifyStaff("New container booking", `${user.full_name} accepted container quote ${q.ref} (${e.ref}), ₦${Math.round(q.total_ngn).toLocaleString()}.`, `/admin/shipments/${id}`, "shipments.assign");
  redirect(`/shipments/${id}?booked=1`);
}

/** Staff record the container and seal number once known. */
export async function containerDetailsAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("updates.post");
  if ("error" in a) return a;
  const s = await db.get("shipments", { id: str(fd, "id") });
  if (!s?.cargo) return { error: "Not a cargo file." };
  const next = { ...s.cargo, container_no: str(fd, "container_no", 20).toUpperCase(), seal_no: str(fd, "seal_no", 30) };
  await db.update("shipments", { id: s.id }, { cargo: next, updated_at: nowIso() });
  await audit(a.user, "cargo.details", "shipment", s.id, { shipmentId: s.id, before: { container_no: s.cargo.container_no, seal_no: s.cargo.seal_no }, after: { container_no: next.container_no, seal_no: next.seal_no } });
  revalidatePath(`/admin/shipments/${s.id}`);
  return { ok: "Saved." };
}
