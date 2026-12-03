import { SettingsForm, TableEditor } from "@/components/RateEditors";
import { db } from "@/lib/db";

export const metadata = { title: "Admin · Quote rates" };

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="card min-w-0 p-5">
      <h2 className="text-lg font-extrabold">{title}</h2>
      <p className="mb-4 text-sm text-ink-2">{note}</p>
      {children}
    </section>
  );
}

export default async function RatesPage() {
  const [settings, freight, towing, delivery, refs] = await Promise.all([
    db.list("rate_settings", { order: ["sort", "asc"] }),
    db.list("freight_lanes", { order: ["us_port", "asc"] }),
    db.list("towing_zones", { order: ["zip_from", "asc"] }),
    db.list("delivery_zones", { order: ["sort", "asc"] }),
    db.list("reference_values", { order: ["make", "asc"] }),
  ]);
  const ports = Array.from(new Set([...freight.map((f) => f.us_port), ...towing.map((t) => t.us_port)])).sort();
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Quote rate tables</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Every instant quote is built from these tables. The starting figures are placeholders from the blueprint. Replace them with written rate cards, and have the
          licensed agent confirm anything marked VERIFY before quoting a client.
        </p>
      </div>
      <Section title="Rates, fees and exchange rate" note="Update the Customs exchange rate daily. Duty lines follow the Customs formula: duty, surcharge, levy, ECOWAS, processing, green tax, then VAT on the total.">
        <SettingsForm rows={settings} />
      </Section>
      <Section title="Ocean freight" note="Per car, US port to Lagos. Container rows are our share of a box. Set a valid-until date from the carrier's quote.">
        <TableEditor
          table="freight_lanes"
          initial={freight as never}
          cols={[
            { key: "us_port", label: "US port" },
            { key: "method", label: "Method", options: ["container", "roro"] },
            { key: "size_class", label: "Size", options: ["sedan", "suv", "pickup"] },
            { key: "usd", label: "US$", type: "number" },
            { key: "valid_until", label: "Valid until", type: "date" },
          ]}
        />
        <p className="mt-2 text-xs text-ink-2">Ports in use: {ports.join(", ")}</p>
      </Section>
      <Section title="US towing zones" note="By the first three digits of the pickup ZIP code. The zone also picks the export port.">
        <TableEditor
          table="towing_zones"
          initial={towing as never}
          cols={[
            { key: "label", label: "Area", width: "34%" },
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
          initial={delivery as never}
          cols={[
            { key: "name", label: "Area", width: "60%" },
            { key: "ngn", label: "₦", type: "number" },
            { key: "sort", label: "Order", type: "number" },
          ]}
        />
      </Section>
      <Section title="Customs reference values" note="The quote uses the higher of the price paid and this value, so a low invoice never gives a low duty estimate.">
        <TableEditor
          table="reference_values"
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
