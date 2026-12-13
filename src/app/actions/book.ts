"use server";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { AGREEMENT_VERSION } from "@/lib/config";
import { db, nowIso, uid } from "@/lib/db";
import { shipmentDefaults, stageEvent } from "@/lib/factory";
import { notifyClient, notifyStaff } from "@/lib/notify";
import { nextShipmentRef } from "@/lib/portal";
import { getConfig } from "@/lib/settings";
import { isClearing, weDeliver } from "@/lib/stages";

export async function bookAction(_: { error?: string } | undefined, fd: FormData): Promise<{ error?: string } | undefined> {
  const ref = String(fd.get("ref") ?? "");
  const user = await requireUser(`/book/${ref}`);
  const q = await db.get("quotes", { ref });
  if (!q) return { error: "We couldn't find that quote." };
  if (new Date(q.expires_at) < new Date()) return { error: "This quote has expired. Please get a new price at today's rates." };
  if (q.user_id && q.user_id !== user.id) return { error: "This quote belongs to another account." };
  const existing = await db.get("shipments", { quote_id: q.id });
  if (existing) redirect(`/shipments/${existing.id}`);

  const consignee = String(fd.get("consignee_name") ?? "").trim().slice(0, 190);
  const phone = String(fd.get("phone") ?? "").trim().slice(0, 40);
  const vin = String(fd.get("vin") ?? "").trim().toUpperCase();
  const address = String(fd.get("delivery_address") ?? "").trim().slice(0, 250);
  const service = q.input.service;
  if (!consignee) return { error: "Enter the importer's full name, exactly as on their ID." };
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return { error: "Enter the car's full 17-character VIN. It must match the title." };
  if (weDeliver(service) && address.length < 8) return { error: "Enter the full delivery address." };
  if (isClearing(service) && String(fd.get("bl_number") ?? q.input.bl_number).trim().length < 4) return { error: "Enter the bill of lading number." };
  if (fd.get("agree_version") !== AGREEMENT_VERSION) return { error: "The agreement was updated. Please read it again and confirm." };
  if (!fd.get("agree")) return { error: "Please read and accept the agreement to book." };

  const shipRef = await nextShipmentRef();
  const id = uid();
  const now = nowIso();
  const review = q.review ?? [];
  await db.update("quotes", { id: q.id }, { user_id: user.id });
  await db.insert("shipments", {
    ...shipmentDefaults(),
    id,
    ref: shipRef,
    user_id: user.id,
    quote_id: q.id,
    service,
    method: q.input.method,
    vehicle: { vin, year: q.input.year, make: q.input.make, model: q.input.model, engine_cc: q.input.engine_cc, manufacture_year: q.input.manufacture_year || undefined },
    consignee_name: consignee,
    phone: phone || user.phone,
    pickup_zip: q.input.pickup_zip,
    delivery_address: weDeliver(service) ? address : isClearing(service) ? "Released to you at the port" : "Documents handed over in Lagos",
    terminal: q.input.terminal || null,
    shipping_line: q.input.shipping_line || null,
    bl_number: String(fd.get("bl_number") ?? q.input.bl_number).trim().slice(0, 80) || null,
    eta: isClearing(service) && q.input.arrival_status === "at_sea" && q.input.arrival_date ? new Date(q.input.arrival_date).toISOString() : null,
    arrived_at: isClearing(service) && q.input.arrival_status === "arrived" && q.input.arrival_date ? new Date(q.input.arrival_date).toISOString() : null,
    review_status: review.length ? "pending" : "none",
    review_reasons: review.length ? review : null,
    agreement_version: AGREEMENT_VERSION,
    agreed_at: now,
    created_at: now,
    updated_at: now,
  });
  await db.insert(
    "stage_events",
    stageEvent({
      id: uid(),
      shipment_id: id,
      stage: 1,
      kind: "completed",
      note: `Booked from instant quote ${q.ref}. Agreement ${AGREEMENT_VERSION} accepted. Please upload the documents on the checklist.`,
      proof_path: `quote/${q.ref}`,
      proof_name: `Quote ${q.ref}`,
      created_by: user.id,
      actor_name: user.full_name,
      created_at: now,
    }),
  );
  // Snapshot of the agreement wording the client accepted, so it can be shown exactly later.
  const [company, insurance, policies, services] = await Promise.all([getConfig("company"), getConfig("insurance"), getConfig("policies"), getConfig("services")]);
  await audit(user, "shipment.booked", "shipment", id, {
    shipmentId: id,
    after: { ref: shipRef, quote: q.ref, total: q.total_ngn, agreement_version: AGREEMENT_VERSION, review, agreement: { company, insurance, policies, boundary: services[service] } },
  });
  await notifyClient(user.id, "booking", { vehicle: `${q.input.year} ${q.input.make} ${q.input.model}`, ref: shipRef }, `/shipments/${id}`);
  await notifyStaff(
    review.length ? "New booking: manual review needed" : "New booking",
    `${user.full_name} booked a ${q.input.year} ${q.input.make} ${q.input.model} (VIN ${vin}) from quote ${q.ref}, ₦${Math.round(q.total_ngn).toLocaleString()}.${review.length ? ` Review: ${review.join(" ")}` : ""}`,
    `/admin/shipments/${id}`,
    review.length ? ["shipments.assign", "review.clear"] : "shipments.assign",
  );
  redirect(`/shipments/${id}?booked=1`);
}
