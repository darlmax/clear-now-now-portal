import Link from "next/link";
import { Mark } from "@/components/Logo";
import { STAGES } from "@/lib/stages";

const SERVICES = [
  {
    title: "Shipping",
    sub: "From the US seller to the Lagos terminal.",
    items: ["Pickup with photos and condition report", "US export filing (EEI and ITN)", "RoRo or container booking", "Marine insurance and tracking"],
  },
  {
    title: "Clearing",
    sub: "Through Nigeria Customs and the port.",
    items: ["Form M with your bank", "PAAR and duty assessment", "Examination and Customs release", "Shipping line and terminal release"],
  },
  {
    title: "Delivery",
    sub: "From the port gate to your door.",
    items: ["Gate-out and live updates", "Joint inspection at handover", "Signed delivery note and photos", "Full paper pack for plate registration"],
  },
];

const PROMISES = [
  ["Price in a minute", "One estimated price for the whole journey before you book. No account needed."],
  ["Proof at every stage", "A stage turns green only when its receipt, photo or document is in your portal."],
  ["Pay in four stages", "Each bill is tied to a real amount. Duty is paid straight to Customs through the bank."],
  ["Cleared inside 30 days", "Form M, PAAR and duty are done while your car is at sea, so it leaves the port fast."],
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="pointer-events-none absolute -right-24 -bottom-24 opacity-[0.07]">
          <Mark size={520} color="#fff" tick="#fff" />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <p className="font-display text-sm font-medium tracking-[0.2em] text-green-2 italic">SHIP · CLEAR · DELIVER</p>
            <h1 className="mt-3 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
              From a US car lot to your door in Nigeria.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              You bought the car. We ship it, clear it through Customs with our licensed customs agent, and deliver it to your door. Every stage tracked, every naira backed by a
              receipt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="btn-amber text-base">
                Get an instant quote
              </Link>
              <Link href="/login" className="btn border border-white/25 text-base text-white hover:bg-white/10">
                Track my car
              </Link>
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 text-navy shadow-2xl">
            <p className="text-xs font-bold tracking-wider text-ink-2">CNN-2026-004821</p>
            <p className="text-lg font-extrabold">2018 Toyota Corolla</p>
            <p className="mt-2 font-bold text-green">Arrived in Lagos</p>
            <p className="text-sm text-ink-2">Stage 9 of 14 · PTML terminal</p>
            <div className="mt-3 h-2 rounded-full bg-mist">
              <div className="h-full w-[64%] rounded-full bg-green" />
            </div>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {[
                ["Duty paid", "receipt"],
                ["PAAR issued", "PDF"],
                ["Sailed", "bill of lading"],
              ].map(([a, b]) => (
                <li key={a} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-green" /> {a} <span className="text-ink-2">· {b}</span>
                </li>
              ))}
              <li className="flex items-center gap-2">
                <span className="size-2.5 rounded-full border-2 border-amber" /> Exam booked: Tuesday
              </li>
            </ul>
            <p className="mt-3 text-[11px] text-ink-2">Illustration</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-extrabold tracking-tight">Three services, one journey</h2>
        <p className="mt-2 max-w-2xl text-ink-2">Take the full package, or ship only and clear with your own licensed agent.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {SERVICES.map((s) => (
            <div key={s.title} className="card p-6">
              <p className="wordmark text-2xl text-green">{s.title.toUpperCase()}</p>
              <p className="mt-1 text-sm text-ink-2">{s.sub}</p>
              <ul className="mt-4 flex flex-col gap-2 text-sm">
                {s.items.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-green" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-mist">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">You see every stage</h2>
            <p className="mt-2 text-ink-2">Fourteen stages from booking to your door, each with its proof, plus SMS, WhatsApp and email updates as your car moves.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {PROMISES.map(([t, d]) => (
                <div key={t} className="card p-4">
                  <p className="font-extrabold">{t}</p>
                  <p className="mt-1 text-sm text-ink-2">{d}</p>
                </div>
              ))}
            </div>
          </div>
          <ol className="card grid grid-cols-1 gap-x-6 p-5 text-sm sm:grid-cols-2">
            {STAGES.map((s) => (
              <li key={s.no} className="flex items-center gap-3 border-b border-line py-2 last:border-0 sm:[&:nth-last-child(2)]:border-0">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-extrabold text-white">{s.no}</span>
                {s.title}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight">What will your car cost, door to door?</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink-2">Left-hand drive, made in the last 12 years, clean title. Enter the VIN or the make and model to see your price.</p>
        <Link href="/quote" className="btn-primary mt-6 text-base">
          Get my instant quote
        </Link>
      </section>
    </>
  );
}
