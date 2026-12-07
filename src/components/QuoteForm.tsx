"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { quoteAction, saveQuoteAction } from "@/app/actions/quote";
import { date } from "@/lib/format";
import { BASE_PATH } from "@/lib/links";
import type { DeliveryZone, QuoteInput, QuoteResult, Service } from "@/lib/types";
import { QuoteBreakdown } from "./QuoteBreakdown";

const START: QuoteInput = {
  vin: "",
  make: "",
  model: "",
  year: 0,
  manufacture_year: 0,
  manufacture_month: 0,
  engine_cc: 0,
  fuel: "petrol",
  size_class: "sedan",
  left_hand_drive: true,
  condition: "runs",
  title_status: "clean",
  clean_title: true,
  runs: true,
  price_paid_usd: 0,
  pickup_zip: "",
  service: "full",
  method: "container",
  delivery_zone_id: "",
  delivery_address: "",
  arrival_status: "",
  arrival_date: "",
  bl_number: "",
  shipping_line: "",
  terminal: "",
  freight_paid_usd: 0,
  insurance_paid_usd: 0,
};

const SERVICES: [Service, string, string][] = [
  ["full", "Full service", "We ship from the US, clear and deliver to your door"],
  ["ship_only", "Ship only", "We ship; you take the papers in Lagos and clear yourself"],
  ["ship_support", "Ship plus support", "We ship and help with Form M and an agent referral"],
  ["clear_only", "Clearing only", "Your car is already shipped; we clear it at the port"],
  ["clear_deliver", "Clearing and delivery", "Already shipped; we clear it and deliver it"],
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div className={`grid gap-2 ${options.length > 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-3"}`} role="radiogroup" aria-label={name}>
      {options.map(([v, label, sub]) => (
        <label key={v} className={`cursor-pointer rounded-xl border px-3 py-2.5 text-sm transition ${value === v ? "border-green bg-green/5 ring-2 ring-green/30" : "border-line hover:bg-mist"}`}>
          <input type="radio" className="sr-only" name={name} checked={value === v} onChange={() => onChange(v)} />
          <span className="block font-bold">{label}</span>
          {sub && <span className="block text-xs text-ink-2">{sub}</span>}
        </label>
      ))}
    </div>
  );
}

export type QuoteExtras = {
  terminals: string[];
  sailings: { port: string; next_sailing: string; note: string }[];
  consolidationNote: string;
  insurance: string;
  holdPolicy: string;
};

export function QuoteForm({ zones, years, initialService, extras }: { zones: DeliveryZone[]; years: number[]; initialService?: Service; extras: QuoteExtras }) {
  const [f, setF] = useState<QuoteInput>({ ...START, service: initialService ?? "full" });
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [expires, setExpires] = useState("");
  const [vinMsg, setVinMsg] = useState("");
  const [saveErr, setSaveErr] = useState("");
  const [pending, start] = useTransition();
  const [saving, startSave] = useTransition();
  const router = useRouter();
  const resultRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof QuoteInput>(k: K, v: QuoteInput[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setResult(null);
  };

  async function lookupVin() {
    setVinMsg("Looking up…");
    try {
      const res = await fetch(`${BASE_PATH}/api/vin/${encodeURIComponent(f.vin.trim())}`);
      const j = await res.json();
      if (!res.ok) return setVinMsg(j.error);
      setF((p) => ({
        ...p,
        make: j.make || p.make,
        model: j.model || p.model,
        year: j.year || p.year,
        engine_cc: j.engine_cc || p.engine_cc,
        fuel: j.fuel || p.fuel,
        size_class: j.size_class || p.size_class,
        left_hand_drive: j.steering ? !/right/i.test(j.steering) : p.left_hand_drive,
      }));
      setVinMsg(j.make ? `Found: ${j.year ?? ""} ${j.make} ${j.model}. Check the details below.` : "No match. Enter the details by hand.");
    } catch {
      setVinMsg("VIN lookup is not available right now. Enter the details by hand.");
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await quoteAction(f);
      setResult(r);
      setExpires(date(new Date(Date.now() + ((r.ok && r.valid_days) || 7) * 86_400_000).toISOString()));
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    });
  }

  function save(book: boolean) {
    setSaveErr("");
    startSave(async () => {
      const r = await saveQuoteAction(f);
      if (r.error || !r.ref) return setSaveErr(r.error ?? "Could not save the quote.");
      router.push(book ? `/book/${r.ref}` : `/quote/${r.ref}?saved=1`);
    });
  }

  const clearing = f.service === "clear_only" || f.service === "clear_deliver";
  const delivers = f.service === "full" || f.service === "clear_deliver";
  const shipsFromUs = !clearing;
  const step = (n: number) => <span className="grid size-7 place-items-center rounded-full bg-navy text-sm text-white">{n}</span>;
  const sailing = extras.sailings.filter((x) => x.next_sailing);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">{step(1)} What do you need?</h2>
          <Choice name="Service" value={f.service} onChange={(v) => set("service", v)} options={SERVICES} />
          {clearing && (
            <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink-2">
              For a car already on its way or already in Lagos. Your Form M must have been opened before the car was shipped; penalties for a late Form M are not covered in this price.
            </p>
          )}
        </section>

        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">{step(2)} Describe the car</h2>
          <div className="field">
            VIN (optional, fills the rest)
            <div className="flex gap-2">
              <input className="input font-mono uppercase" value={f.vin} maxLength={17} onChange={(e) => set("vin", e.target.value)} placeholder="17 characters" />
              <button type="button" className="btn-ghost shrink-0 !px-4" onClick={lookupVin} disabled={f.vin.trim().length !== 17}>
                Look up
              </button>
            </div>
            {vinMsg && <span className="text-xs font-normal text-ink-2">{vinMsg}</span>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="field">
              Make
              <input className="input" value={f.make} onChange={(e) => set("make", e.target.value)} placeholder="Toyota" required />
            </label>
            <label className="field">
              Model
              <input className="input" value={f.model} onChange={(e) => set("model", e.target.value)} placeholder="Corolla" required />
            </label>
            <label className="field">
              Model year
              <select className="input" value={f.year || ""} onChange={(e) => set("year", Number(e.target.value))} required>
                <option value="">Choose</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              Date of manufacture
              <div className="grid grid-cols-[1fr_1.2fr] gap-2">
                <select className="input" aria-label="Month of manufacture" value={f.manufacture_month || ""} onChange={(e) => set("manufacture_month", Number(e.target.value))}>
                  <option value="">Month</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select className="input" aria-label="Year of manufacture" value={f.manufacture_year || ""} onChange={(e) => set("manufacture_year", Number(e.target.value))}>
                  <option value="">Year</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs font-normal text-ink-2">On the sticker inside the driver&apos;s door. The age limit counts from this date, not the model year.</span>
            </div>
            <label className="field">
              Engine size (cc)
              <input className="input" type="number" inputMode="numeric" min={0} step={100} value={f.engine_cc || ""} onChange={(e) => set("engine_cc", Number(e.target.value))} placeholder="1800" />
            </label>
            <label className="field">
              Fuel
              <select className="input" value={f.fuel} onChange={(e) => set("fuel", e.target.value as QuoteInput["fuel"])}>
                <option value="petrol">Petrol</option>
                <option value="diesel">Diesel</option>
                <option value="hybrid">Hybrid</option>
                <option value="electric">Electric</option>
              </select>
            </label>
            <label className="field">
              Body
              <select className="input" value={f.size_class} onChange={(e) => set("size_class", e.target.value as QuoteInput["size_class"])}>
                <option value="sedan">Car or hatchback</option>
                <option value="suv">SUV or minivan</option>
                <option value="pickup">Pickup truck</option>
              </select>
            </label>
            <label className="field">
              Steering
              <select className="input" value={f.left_hand_drive ? "lhd" : "rhd"} onChange={(e) => set("left_hand_drive", e.target.value === "lhd")}>
                <option value="lhd">Left-hand drive</option>
                <option value="rhd">Right-hand drive</option>
              </select>
            </label>
            <label className="field">
              Condition
              <select className="input" value={f.condition} onChange={(e) => set("condition", e.target.value as QuoteInput["condition"])}>
                <option value="runs">Starts and drives</option>
                <option value="non_running">Doesn&apos;t run</option>
                <option value="accident">Accident damaged</option>
                <option value="unknown">Not sure</option>
              </select>
            </label>
            <label className="field">
              Title
              <select className="input" value={f.title_status} onChange={(e) => set("title_status", e.target.value as QuoteInput["title_status"])}>
                <option value="clean">Clean title</option>
                <option value="salvage">Salvage title</option>
                <option value="rebuilt">Rebuilt title</option>
                <option value="pending">Title not received yet</option>
              </select>
            </label>
          </div>
        </section>

        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            {step(3)} {clearing ? "The shipment" : "What you paid and where it is"}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="field">
              Price paid (US$)
              <input className="input" type="number" inputMode="numeric" min={1} value={f.price_paid_usd || ""} onChange={(e) => set("price_paid_usd", Number(e.target.value))} placeholder="6700" required />
            </label>
            {shipsFromUs ? (
              <label className="field">
                US pickup ZIP code
                <input className="input" inputMode="numeric" pattern="\d{5}" maxLength={5} value={f.pickup_zip} onChange={(e) => set("pickup_zip", e.target.value.replace(/\D/g, ""))} placeholder="75201" required />
              </label>
            ) : (
              <label className="field">
                Where is the car now?
                <select className="input" value={f.arrival_status} onChange={(e) => set("arrival_status", e.target.value as QuoteInput["arrival_status"])} required>
                  <option value="">Choose</option>
                  <option value="at_sea">On the ship</option>
                  <option value="arrived">Already in Lagos port</option>
                </select>
              </label>
            )}
            {clearing && (
              <>
                <label className="field">
                  {f.arrival_status === "arrived" ? "Date it arrived" : "Expected arrival"}
                  <input className="input" type="date" value={f.arrival_date} onChange={(e) => set("arrival_date", e.target.value)} />
                </label>
                <label className="field">
                  Bill of lading number
                  <input className="input font-mono uppercase" value={f.bl_number} onChange={(e) => set("bl_number", e.target.value)} placeholder="e.g. GRIM12345678" />
                </label>
                <label className="field">
                  Shipping line
                  <input className="input" value={f.shipping_line} onChange={(e) => set("shipping_line", e.target.value)} placeholder="Grimaldi, Maersk…" />
                </label>
                <label className="field">
                  Terminal
                  <select className="input" value={f.terminal} onChange={(e) => set("terminal", e.target.value)}>
                    <option value="">Not sure</option>
                    {extras.terminals.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Freight you paid (US$)
                  <input className="input" type="number" min={0} value={f.freight_paid_usd || ""} onChange={(e) => set("freight_paid_usd", Number(e.target.value))} placeholder="From the invoice" />
                </label>
                <label className="field">
                  Insurance you paid (US$)
                  <input className="input" type="number" min={0} value={f.insurance_paid_usd || ""} onChange={(e) => set("insurance_paid_usd", Number(e.target.value))} placeholder="If any" />
                </label>
              </>
            )}
          </div>
          {clearing && <p className="text-xs text-ink-2">Customs adds freight and insurance to the car&apos;s value before working out duty. If you leave freight empty we use a typical figure and the quote is shown as indicative.</p>}
          <Choice
            name="Method"
            value={f.method}
            onChange={(v) => set("method", v)}
            options={[
              ["container", "Container", shipsFromUs ? "Better protected; waits for the box to fill" : "Arrived in a container"],
              ["roro", "RoRo", shipsFromUs ? "Driven onto the ship, often sooner" : "Arrived on a RoRo ship"],
            ]}
          />
          {shipsFromUs && f.method === "container" && <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink-2">{extras.consolidationNote}</p>}
          {delivers && (
            <label className="field">
              Deliver to
              <select className="input" value={f.delivery_zone_id} onChange={(e) => set("delivery_zone_id", e.target.value)} required>
                <option value="">Choose an area</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
              <span className="text-xs font-normal text-ink-2">Lagos and Ogun for now. More states soon.</span>
            </label>
          )}
        </section>

        <button className="btn-primary text-base" disabled={pending}>
          {pending ? "Working out your price…" : "See my price"}
        </button>
      </form>

      <div ref={resultRef} className="scroll-mt-20 lg:sticky lg:top-20 lg:self-start">
        {!result && (
          <div className="card flex flex-col gap-3 bg-mist p-6 text-sm text-ink-2">
            <p className="text-lg font-extrabold text-navy">Your price shows here</p>
            <p>One estimated total, line by line, with the payment each line falls in and when you pay it.</p>
            <p>No account needed. To book, you create an account and your file opens at stage 1.</p>
            {shipsFromUs && sailing.length > 0 && (
              <div>
                <p className="font-bold text-navy">Next sailings</p>
                <ul className="mt-1 text-xs">
                  {sailing.map((x) => (
                    <li key={x.port}>
                      {x.port}: {x.next_sailing} {x.note && `(${x.note})`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {result && !result.ok && (
          <div className="card border-danger/40 p-5">
            <p className="text-lg font-extrabold">We can&apos;t quote this car yet</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
              {result.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
        {result?.ok && (
          <div className="flex flex-col gap-4">
            <QuoteBreakdown
              lines={result.lines}
              total={result.total_ngn}
              low={result.low_ngn}
              high={result.high_ngn}
              fx={result.fx_rate}
              fxSnap={result.fx}
              expires={expires}
              service={f.service}
              indicative={result.indicative}
              warnings={result.warnings}
              review={result.review}
            />
            <details className="card px-4 py-3 text-sm">
              <summary className="cursor-pointer font-bold">After the hold date, and insurance</summary>
              <p className="mt-2 text-ink-2">{extras.holdPolicy}</p>
              {shipsFromUs && <p className="mt-2 text-ink-2">Marine insurance: {extras.insurance}</p>}
            </details>
            {saveErr && <p className="text-sm text-danger">{saveErr}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              <button className="btn-amber" onClick={() => save(true)} disabled={saving}>
                Book this quote
              </button>
              <button className="btn-ghost" onClick={() => save(false)} disabled={saving}>
                Save, print or share
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
