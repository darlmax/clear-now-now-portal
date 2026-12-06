"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { notifyCustomer, notifyStaff } from "@/lib/notify";
import { nextShipmentRef } from "@/lib/portal";

export async function bookAction(_: { error?: string } | undefined, fd: FormData): Promise<{ error?: string } | undefined> {
  const ref = String(fd.get("ref") ?? "");
  const user = await requireUser(`/book/${ref}`);
  const q = await db.get("quotes", { ref });
  if (!q) return { error: "We couldn't find that quote." };
  if (new Date(q.expires_at) < new Date()) return { error: "This quote has expired. Please get a new price." };
  if (q.user_id && q.user_id !== user.id) return { error: "This quote belongs to another account." };
  const existing = await db.get("shipments", { quote_id: q.id });
  if (existing) redirect(`/shipments/${existing.id}`);

  const consignee = String(fd.get("consignee_name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  const vin = String(fd.get("vin") ?? "").trim().toUpperCase();
  const address = String(fd.get("delivery_address") ?? "").trim();
  if (!consignee) return { error: "Enter the importer's full name, exactly as on their ID." };
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return { error: "Enter the car's full 17-character VIN. It must match the title." };
  if (q.input.service === "full" && address.length < 8) return { error: "Enter the full delivery address." };
  if (!fd.get("agree")) return { error: "Please confirm the terms to book." };

  const shipRef = await nextShipmentRef();
  const id = uid();
  const now = nowIso();
  await db.update("quotes", { id: q.id }, { user_id: user.id });
  await db.insert("shipments", {
    id,
    ref: shipRef,
    user_id: user.id,
    quote_id: q.id,
    service: q.input.service,
    method: q.input.method,
    vehicle: { vin, year: q.input.year, make: q.input.make, model: q.input.model, engine_cc: q.input.engine_cc },
    consignee_name: consignee,
    phone: phone || user.phone,
    pickup_zip: q.input.pickup_zip,
    delivery_address: q.input.service === "full" ? address : "Documents handed over in Lagos",
    current_stage: 1,
    status: "active",
    terminal: null,
    vessel: null,
    eta: null,
    arrived_at: null,
    firm_lines: null,
    firm_total_ngn: null,
    firm_status: "none",
    firm_note: null,
    firm_sent_at: null,
    firm_decided_at: null,
    port_alert_day: 0,
    created_at: now,
    updated_at: now,
  });
  await db.insert("stage_events", {
    id: uid(),
    shipment_id: id,
    stage: 1,
    kind: "completed",
    note: `Booked from instant quote ${q.ref}. Please upload the documents on the checklist.`,
    proof_path: `quote/${q.ref}`,
    proof_name: `Quote ${q.ref}`,
    created_by: user.id,
    created_at: now,
  });
  await notifyCustomer(user.id, "Booking received", `Your ${q.input.year} ${q.input.make} ${q.input.model} is booked. Upload your documents to start the checks.`, `/shipments/${id}`);
  await notifyStaff("New booking", `${user.full_name} booked a ${q.input.year} ${q.input.make} ${q.input.model} (VIN ${vin}) from quote ${q.ref}, ₦${Math.round(q.total_ngn).toLocaleString()}.`, `/admin/shipments/${id}`);
  redirect(`/shipments/${id}?booked=1`);
}
