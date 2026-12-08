import Link from "next/link";
import { priceCargoAction, updateCargoAction } from "@/app/actions/cargo";
import { CARGO_SERVICES } from "@/lib/cargo";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn, usd } from "@/lib/format";

export const metadata = { title: "Staff · Cargo enquiries" };

export default async function CargoAdmin() {
  await requirePerm("cargo.manage", "/admin/cargo");
  const [list, quotes, approvals] = await Promise.all([db.list("cargo_enquiries", { order: ["created_at", "desc"], limit: 200 }), db.list("quotes"), db.list("approvals", { where: { kind: "cargo_quote" } })]);
  const STARTER = ["Customs duty, levies and VAT (per PAAR)", "Terminal charges", "Shipping line charges and container deposit", "Licensed agent and documentation", "Haulage to delivery address", "Ocean freight"];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Container cargo enquiries</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Priced by hand: the licensed agent confirms the HS code, permits and duty, and builds the quote line by line. A second person approves it; then the client gets a link to accept it, and the file runs
        through container stages, milestone bills and proof of delivery like any other.
      </p>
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
            {(() => {
              const q = quotes.find((x) => x.id === e.quote_id);
              const pending = approvals.find((x) => x.status === "pending" && (x.payload as { enquiry_id?: string }).enquiry_id === e.id);
              return (
                <p className="mt-2 text-sm">
                  {e.shipment_id ? (
                    <Link href={`/admin/shipments/${e.shipment_id}`} className="font-bold text-sea underline">
                      Booked: open the file
                    </Link>
                  ) : q ? (
                    <span className="font-bold text-green">Quote {q.ref} sent to the client, {ngn(q.total_ngn)}</span>
                  ) : pending ? (
                    <Link href="/admin/approvals" className="font-bold text-amber-700 underline">
                      Quote waiting for a second person&apos;s approval
                    </Link>
                  ) : null}
                </p>
              );
            })()}
            {!e.shipment_id && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-bold text-sea">Price it and send a quote</summary>
                <ActionForm action={priceCargoAction} submit="Save quote and ask for approval" btn="btn-primary !py-2.5" className="mt-2">
                  <input type="hidden" name="id" value={e.id} />
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select name="service" defaultValue={e.service === "clear_only" ? "clear_deliver" : "full"} className="input">
                      {CARGO_SERVICES.map((x) => (
                        <option key={x.key} value={x.key}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                    <input name="hs_code" defaultValue={e.hs_code} className="input" placeholder="HS code" />
                    <input name="valid_days" type="number" defaultValue={7} className="input" placeholder="Quote held for (days)" />
                  </div>
                  <p className="text-xs font-bold text-ink-2">Cost lines (third-party money, passed through at cost). Payment: 1 booking, 2 duty, 3 port, 4 before release or delivery.</p>
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_90px]">
                      <input name={`l${i}_label`} defaultValue={STARTER[i] ?? ""} className="input" placeholder="Line, e.g. Terminal charges" />
                      <input name={`l${i}_ngn`} className="input" inputMode="numeric" placeholder="₦" />
                      <select name={`l${i}_pay`} defaultValue={String(i === 0 ? 2 : i === 5 ? 1 : i === 4 ? 4 : 3)} className="input">
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            Pay {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input name="fee" className="input" inputMode="numeric" placeholder="Our service fee ₦" />
                    <input name="fee_upfront" className="input" inputMode="numeric" placeholder="Part of the fee at booking (default half)" />
                  </div>
                  <p className="text-xs text-ink-2">Leave a line&apos;s amount empty to drop it.</p>
                </ActionForm>
              </details>
            )}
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
