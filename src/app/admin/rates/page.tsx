import Link from "next/link";
import { FxMarketButton, FxProposeForm, SettingsForm, TableEditor } from "@/components/RateEditors";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { CURRENCIES, EXTRA_CURRENCIES } from "@/lib/currency";
import { currentFx, FX_LABEL, FX_NOTE, fxCurrency } from "@/lib/fx";
import { can } from "@/lib/roles";
import type { FxKind } from "@/lib/types";

export const metadata = { title: "Staff · Rates and exchange rates" };

function Section({ title, note, children, id }: { title: string; note: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="card min-w-0 p-5">
      <h2 className="text-lg font-extrabold">{title}</h2>
      <p className="mb-4 text-sm text-ink-2">{note}</p>
      {children}
    </section>
  );
}

const KINDS: FxKind[] = ["customs", "supplier", "customer"];
const EXTRA: FxKind[] = EXTRA_CURRENCIES.map((c) => `customer_${c}` as FxKind);

export default async function RatesPage() {
  const me = await requirePerm("rates.view", "/admin/rates");
  const canPropose = can(me.role, "rates.propose");
  const [settings, freight, towing, delivery, refs, fxAll, pending, profiles] = await Promise.all([
    db.list("rate_settings", { order: ["sort", "asc"] }),
    db.list("freight_lanes", { order: ["us_port", "asc"] }),
    db.list("towing_zones", { order: ["zip_from", "asc"] }),
    db.list("delivery_zones", { order: ["sort", "asc"] }),
    db.list("reference_values", { order: ["make", "asc"] }),
    db.list("fx_rates", { order: ["created_at", "desc"], limit: 60 }),
    db.list("approvals", { where: { status: "pending" } }),
    db.list("profiles"),
  ]);
  const fx = await Promise.all(KINDS.map((k) => currentFx(k)));
  const fxExtra = await Promise.all(EXTRA.map((k) => currentFx(k)));
  const today = new Date().toISOString().slice(0, 10);
  const expired = [...freight, ...towing, ...delivery].filter((f) => f.valid_until && f.valid_until < today).length;
  const unverifiedRows = [...freight, ...towing, ...delivery].filter((f) => !f.verified_at).length;
  const unverifiedSettings = settings.filter((s) => s.verify && !s.verified_at).length;
  const ratePending = pending.filter((a) => a.kind === "rate_change" || a.kind === "fx_rate");
  const name = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Rates and exchange rates</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Every instant quote is built from these figures. Changes are proposals: a second authorised person approves them before quotes use them, and older quotes keep the rates
          they were made with. While anything below is unverified or expired, quotes show as <b>indicative</b> and firm quotes can&apos;t be sent.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Exchange rates not verified", fx.filter((r) => !r?.approved_by).length],
          ["Rate settings not verified", unverifiedSettings],
          ["Supplier rows not verified", unverifiedRows],
          ["Supplier rows expired", expired],
        ].map(([l, n]) => (
          <div key={l} className={`rounded-xl p-3 ${Number(n) > 0 ? "bg-amber/15" : "bg-green/10"}`}>
            <p className="text-2xl font-extrabold">{n}</p>
            <p className="text-xs font-semibold">{l}</p>
          </div>
        ))}
      </div>
      {ratePending.length > 0 && (
        <Link href="/admin/approvals" className="rounded-xl bg-amber/20 px-4 py-3 text-sm font-bold">
          {ratePending.length} rate change{ratePending.length > 1 ? "s are" : " is"} waiting for approval →
        </Link>
      )}

      <Section id="fx" title="Three exchange rates" note="Kept separate on purpose. Each has a source, an effective date and an approver. The market feed can only propose the supplier rate.">
        <div className="grid gap-4 md:grid-cols-3">
          {KINDS.map((k, i) => {
            const r = fx[i];
            return (
              <div key={k} className="flex flex-col gap-3 rounded-xl border border-line p-4">
                <div>
                  <p className="font-extrabold">{FX_LABEL[k]}</p>
                  <p className="mt-0.5 text-xs text-ink-2">{FX_NOTE[k]}</p>
                </div>
                <div className={`rounded-lg p-3 ${r?.approved_by && !(r.expires_at && r.expires_at < today) ? "bg-green/10" : "bg-amber/15"}`}>
                  <p className="text-2xl font-extrabold">{r ? `₦${Number(r.rate).toLocaleString()}` : "Not set"}</p>
                  {r && (
                    <p className="text-xs">
                      From {r.effective_date}
                      {r.expires_at ? ` to ${r.expires_at}` : ""} · {r.source}
                      <br />
                      {r.approved_by ? `Approved by ${name(r.approved_by)}` : <b>Placeholder, not verified</b>}
                      {r.expires_at && r.expires_at < today && <b className="text-danger"> · EXPIRED</b>}
                    </p>
                  )}
                </div>
                {canPropose && <FxProposeForm kind={k} label={k === "customs" ? "Customs rate" : k === "supplier" ? "Supplier rate" : "Customer rate"} />}
                {canPropose && k === "supplier" && <FxMarketButton />}
              </div>
            );
          })}
        </div>
        <div className="mt-5 rounded-xl border border-dashed border-line p-4">
          <p className="font-extrabold">Other currencies</p>
          <p className="mt-0.5 text-xs text-ink-2">
            Daily naira rates for charges priced in other currencies, such as later routes from Europe, the UK, China or Dubai. Clients see the charge in its own currency with the naira it converts to at this rate. Same rule: a second person approves each change.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRA.map((k, i) => {
              const r = fxExtra[i];
              const cur = fxCurrency(k) as keyof typeof CURRENCIES;
              return (
                <div key={k} className="flex flex-col gap-2 rounded-xl bg-mist/60 p-3">
                  <p className="text-sm font-extrabold">
                    {CURRENCIES[cur].name} ({cur})
                  </p>
                  <p className={`text-xl font-extrabold ${r?.approved_by ? "" : "text-ink-2"}`}>{r ? `₦${Number(r.rate).toLocaleString()} per ${CURRENCIES[cur].symbol.trim()}1` : "Not set"}</p>
                  {r && <p className="text-[11px] text-ink-2">From {r.effective_date} · {r.approved_by ? `approved by ${name(r.approved_by)}` : "waiting for approval"}</p>}
                  {canPropose && <FxProposeForm kind={k} label={`${cur} rate`} />}
                </div>
              );
            })}
          </div>
        </div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-bold text-sea">History</summary>
          <ul className="mt-2 divide-y divide-line">
            {fxAll.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>
                  {(FX_LABEL[r.kind] ?? r.kind).split(" (")[0]} ₦{Number(r.rate).toLocaleString()} per {fxCurrency(r.kind)} from {r.effective_date} · {r.source}
                </span>
                <span className="text-xs text-ink-2">
                  {r.status}
                  {r.approved_at ? ` ${dateTime(r.approved_at)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </Section>

      <Section title="Duty, levies, fees and limits" note="Duty lines follow the Customs formula: duty, surcharge, levy, ECOWAS, processing, green tax, then VAT on the total. The licensed agent must tick each Customs figure as checked.">
        <SettingsForm rows={settings.map((s) => ({ ...s, verifier: name(s.verified_by) }))} canPropose={canPropose} />
      </Section>
      <Section title="Ocean freight" note="Per car, US port to Lagos, from the carrier's written rate card. Container rows are our share of a box.">
        <TableEditor
          table="freight_lanes"
          canPropose={canPropose}
          initial={freight as never}
          cols={[
            { key: "us_port", label: "US port" },
            { key: "method", label: "Method", options: ["container", "roro"] },
            { key: "size_class", label: "Size", options: ["sedan", "suv", "pickup"] },
            { key: "usd", label: "US$", type: "number" },
          ]}
        />
      </Section>
      <Section title="US towing zones" note="By the first three digits of the pickup ZIP code. The zone also picks the export port.">
        <TableEditor
          table="towing_zones"
          canPropose={canPropose}
          initial={towing as never}
          cols={[
            { key: "label", label: "Area", wide: true },
            { key: "zip_from", label: "ZIP from", type: "number" },
            { key: "zip_to", label: "ZIP to", type: "number" },
            { key: "us_port", label: "Export port" },
            { key: "usd", label: "US$", type: "number" },
          ]}
        />
      </Section>
      <Section title="Delivery zones" note="Door delivery by area, from the haulier's zone card.">
        <TableEditor
          table="delivery_zones"
          canPropose={canPropose}
          initial={delivery as never}
          cols={[
            { key: "name", label: "Area", wide: true },
            { key: "ngn", label: "₦", type: "number" },
            { key: "sort", label: "Order", type: "number" },
          ]}
        />
      </Section>
      <Section title="Customs reference values" note="The quote uses the higher of the price paid and this value, so a low invoice never gives a low duty estimate. Cars with no reference value go to manual review.">
        <TableEditor
          table="reference_values"
          canPropose={canPropose}
          supplier={false}
          initial={refs as never}
          cols={[
            { key: "make", label: "Make" },
            { key: "model", label: "Model" },
            { key: "year_from", label: "From year", type: "number" },
            { key: "year_to", label: "To year", type: "number" },
            { key: "usd", label: "US$", type: "number" },
          ]}
        />
      </Section>
    </div>
  );
}
