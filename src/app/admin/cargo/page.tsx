import { updateCargoAction } from "@/app/actions/cargo";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn, usd } from "@/lib/format";

export const metadata = { title: "Staff · Cargo enquiries" };

export default async function CargoAdmin() {
  await requirePerm("cargo.manage", "/admin/cargo");
  const list = await db.list("cargo_enquiries", { order: ["created_at", "desc"], limit: 200 });
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Container cargo enquiries</h1>
      <p className="mt-1 max-w-3xl text-ink-2">Priced by hand: the licensed agent confirms the HS code, permits and duty. Never use the car calculator for general cargo.</p>
      {list.length === 0 && <p className="card mt-5 p-6 text-center text-ink-2">No enquiries yet.</p>}
      <ul className="mt-5 flex flex-col gap-3">
        {list.map((e) => (
          <li key={e.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-extrabold">
                  {e.ref} · {e.name}
                </p>
                <p className="text-sm">
                  {e.container} · {e.service === "clear_only" ? "Clearing only" : "Ship and clear"} · {e.origin || "origin not given"}
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap">{e.commodity}</p>
                <p className="mt-1 text-xs text-ink-2">
                  {e.weight_kg ? `${e.weight_kg} kg · ` : ""}
                  {e.volume_cbm ? `${e.volume_cbm} m³ · ` : ""}
                  {e.value_usd ? `${usd(e.value_usd)} · ` : ""}
                  {e.email} · {e.phone} · {dateTime(e.created_at)}
                </p>
                {e.permits && <p className="mt-1 text-xs">Permits: {e.permits}</p>}
                {e.notes && <p className="mt-1 text-xs">Notes: {e.notes}</p>}
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${e.status === "new" ? "bg-amber" : e.status === "closed" ? "bg-mist" : "bg-green/15 text-green"}`}>
                {e.status}
                {e.quoted_ngn ? ` · ${ngn(e.quoted_ngn)}` : ""}
              </span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-bold text-sea">Update</summary>
              <ActionForm action={updateCargoAction} submit="Save" className="mt-2">
                <input type="hidden" name="id" value={e.id} />
                <div className="grid gap-2 sm:grid-cols-3">
                  <select name="status" defaultValue={e.status} className="input">
                    {["new", "reviewing", "quoted", "closed"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <input name="hs_code" defaultValue={e.hs_code} className="input" placeholder="HS code" />
                  <input name="quoted_ngn" type="number" defaultValue={e.quoted_ngn ?? ""} className="input" placeholder="Quoted ₦" />
                </div>
                <textarea name="staff_note" defaultValue={e.staff_note} className="input" rows={2} placeholder="Internal note" />
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
