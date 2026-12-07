"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { quoteAction, saveQuoteAction } from "@/app/actions/quote";
import { date } from "@/lib/format";
import { BASE_PATH } from "@/lib/links";
import type { DeliveryZone, QuoteInput, QuoteResult } from "@/lib/types";
import { QuoteBreakdown } from "./QuoteBreakdown";

const START: QuoteInput = {
  vin: "",
  make: "",
  model: "",
  year: 0,
  engine_cc: 0,
  fuel: "petrol",
  size_class: "sedan",
  left_hand_drive: true,
  clean_title: true,
  runs: true,
  price_paid_usd: 0,
  pickup_zip: "",
  service: "full",
  method: "container",
  delivery_zone_id: "",
  delivery_address: "",
};

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={name}>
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

export function QuoteForm({ zones, years }: { zones: DeliveryZone[]; years: number[] }) {
  const [f, setF] = useState<QuoteInput>(START);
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

  const full = f.service === "full";

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <span className="grid size-7 place-items-center rounded-full bg-navy text-sm text-white">1</span> Describe the car
          </h2>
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
              Year made
              <select className="input" value={f.year || ""} onChange={(e) => set("year", Number(e.target.value))} required>
                <option value="">Choose</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Engine size (cc)
              <input className="input" type="number" inputMode="numeric" min={0} step={100} value={f.engine_cc || ""} onChange={(e) => set("engine_cc", Number(e.target.value))} placeholder="1800" required />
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
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {(
              [
                ["left_hand_drive", "Left-hand drive"],
                ["clean_title", "Clean title (or lien letter)"],
                ["runs", "Car starts and drives"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2.5 font-semibold">
                <input type="checkbox" className="size-4 accent-green" checked={f[k]} onChange={(e) => set(k, e.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </section>

        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <span className="grid size-7 place-items-center rounded-full bg-navy text-sm text-white">2</span> What you paid and where it is
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="field">
              Price paid (US$)
              <input className="input" type="number" inputMode="numeric" min={1} value={f.price_paid_usd || ""} onChange={(e) => set("price_paid_usd", Number(e.target.value))} placeholder="6700" required />
            </label>
            <label className="field">
              US pickup ZIP code
              <input className="input" inputMode="numeric" pattern="\d{5}" maxLength={5} value={f.pickup_zip} onChange={(e) => set("pickup_zip", e.target.value.replace(/\D/g, ""))} placeholder="75201" required />
            </label>
          </div>
        </section>

        <section className="card flex flex-col gap-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <span className="grid size-7 place-items-center rounded-full bg-navy text-sm text-white">3</span> Choose the service
          </h2>
          <Choice
            name="Service"
            value={f.service}
            onChange={(v) => set("service", v)}
            options={[
              ["full", "Full service", "Ship, clear and deliver"],
              ["ship_only", "Ship only", "Papers handed over in Lagos"],
              ["ship_support", "Ship plus support", "Form M help, agent referral"],
            ]}
          />
          <Choice
            name="Method"
            value={f.method}
            onChange={(v) => set("method", v)}
            options={[
              ["container", "Container", "Better protected"],
              ["roro", "RoRo", "Driven onto the ship, often cheapest"],
            ]}
          />
          {full && (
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
            <p>One estimated total for shipping, clearing and door delivery, line by line, with the bill each line falls in.</p>
            <p>No account needed. To book, you create an account and your file opens at stage 1.</p>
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
            <QuoteBreakdown lines={result.lines} total={result.total_ngn} low={result.low_ngn} high={result.high_ngn} fx={result.fx_rate} expires={expires} />
            {saveErr && <p className="text-sm text-danger">{saveErr}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              <button className="btn-amber" onClick={() => save(true)} disabled={saving}>
                Book this quote
              </button>
              <button className="btn-ghost" onClick={() => save(false)} disabled={saving}>
                Save and share
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
