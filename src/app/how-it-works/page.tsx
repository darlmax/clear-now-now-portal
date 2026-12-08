import Link from "next/link";
import { HeroPhotos } from "@/components/HeroPhotos";
import { Reveal } from "@/components/Reveal";
import { stagesFor, payStagesFor } from "@/lib/stages";
import { homepageText } from "@/lib/wording";

export const metadata = {
  title: "How it works",
  description: "How Clear Now Now ships, clears and delivers vehicles, containers and general cargo to Nigeria: one price, staged payments and every step tracked with proof.",
};

const CARGO_ICON = [
  // vehicle
  <svg key="v" viewBox="0 0 48 48" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 30l4-10a4 4 0 0 1 3.7-2.5h20.6A4 4 0 0 1 38 20l4 10v7H6z" />
    <path d="M6 30h36" />
    <circle cx="14" cy="37" r="3.5" />
    <circle cx="34" cy="37" r="3.5" />
  </svg>,
  // container
  <svg key="c" viewBox="0 0 48 48" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="5" y="13" width="38" height="24" rx="2" />
    <path d="M12 17v16M19 17v16M26 17v16M33 17v16" />
  </svg>,
  // cargo boxes
  <svg key="g" viewBox="0 0 48 48" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 24h16v16H6zM26 24h16v16H26zM16 8h16v16H16z" />
    <path d="M12 24v5M32 24v5M22 8v5" />
  </svg>,
];

const STEP_COLOR = ["bg-navy text-white", "bg-sea text-white", "bg-[#0e6f8f] text-white", "bg-amber text-navy", "bg-green text-white", "bg-navy text-white"];

export default async function HowItWorks() {
  const h = await homepageText();
  const stages = stagesFor("full");
  const pay = payStagesFor("full");
  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 -z-10" aria-hidden>
          <HeroPhotos urls={["builtin:ship-berth-dusk"]} />
          <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/75 to-navy/30" />
        </div>
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="cnn-rise text-xs font-extrabold tracking-[0.2em] text-green-2 uppercase">How it works</p>
          <h1 className="cnn-rise mt-2 max-w-3xl text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl" style={{ animationDelay: ".1s" }}>
            {h.how_heading}
          </h1>
          <p className="cnn-rise mt-5 max-w-2xl text-lg text-white/85" style={{ animationDelay: ".25s" }}>
            {h.how_intro}
          </p>
          <div className="cnn-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".4s" }}>
            <Link href="/quote" className="btn-amber text-base">
              Price a vehicle now
            </Link>
            <Link href="/cargo" className="btn border border-white/30 bg-white/5 text-base text-white backdrop-blur hover:bg-white/15">
              Send a cargo enquiry
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <Reveal>
          <h2 className="text-3xl font-extrabold tracking-tight">What we move</h2>
        </Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {h.how_cargo.map((c, i) => (
            <Reveal key={c.title + i} delay={i * 90}>
              <Link href={c.link || "/cargo"} className="card flex h-full flex-col gap-3 p-6 transition hover:-translate-y-0.5 hover:border-green hover:shadow-md">
                <span className={`grid size-14 place-items-center rounded-2xl ${["bg-navy text-white", "bg-sea text-white", "bg-amber text-navy"][i % 3]}`}>{CARGO_ICON[i % CARGO_ICON.length]}</span>
                <p className="text-lg font-extrabold text-navy">{c.title}</p>
                <p className="flex-1 text-sm text-ink-2">{c.text}</p>
                <span className="text-sm font-bold text-sea">{c.link?.startsWith("/quote") ? "Get an instant quote →" : "Send an enquiry →"}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <Reveal>
          <h2 className="text-3xl font-extrabold tracking-tight">Step by step</h2>
          <p className="mt-2 max-w-2xl text-ink-2">What you do, and what we do for you, at each step.</p>
        </Reveal>
        <ol className="relative mt-8 flex flex-col gap-5 before:absolute before:top-4 before:bottom-4 before:left-[27px] before:w-0.5 before:bg-line sm:before:left-[31px]">
          {h.how_steps.map((st, i) => (
            <li key={st.title + i} className="relative">
              <Reveal delay={60} className="flex gap-4 sm:gap-6">
                <span className={`relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl border-4 border-white text-xl font-extrabold shadow-md sm:size-16 ${STEP_COLOR[i % STEP_COLOR.length]}`}>{i + 1}</span>
                <div className="card flex-1 p-5">
                  <p className="text-lg font-extrabold text-navy">{st.title}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-amber/10 p-3">
                      <p className="text-[11px] font-extrabold tracking-wider text-[#8a5a00] uppercase">You</p>
                      <p className="mt-1 text-sm">{st.you}</p>
                    </div>
                    <div className="rounded-xl bg-green/10 p-3">
                      <p className="text-[11px] font-extrabold tracking-wider text-green uppercase">We</p>
                      <p className="mt-1 text-sm">{st.we}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-mist">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-extrabold tracking-tight">You pay in stages</h2>
            <p className="mt-2 text-ink-2">Never the whole amount up front. Each bill is sent when its stage is reached, and every payment has an official receipt. Charges priced in dollars show in dollars, with the naira amount at our rate.</p>
            <ol className="mt-6 flex flex-col gap-3">
              {([1, 2, 3, 4] as const).map((n) => (
                <li key={n} className="card flex gap-3 p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-sm font-extrabold text-white">{n}</span>
                  <div>
                    <p className="font-extrabold">{pay[n].title}</p>
                    <p className="text-sm text-ink-2">{pay[n].covers}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal delay={120}>
            <h2 className="text-3xl font-extrabold tracking-tight">Every stage, with proof</h2>
            <p className="mt-2 text-ink-2">{h.how_example}</p>
            <ol className="card mt-6 grid grid-cols-1 gap-x-6 p-5 text-sm sm:grid-cols-2">
              {stages.map((s) => (
                <li key={s.no} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-green text-[11px] font-extrabold text-white">{s.no}</span>
                  <span>
                    {s.title}
                    <span className="block text-[11px] text-ink-2">Proof: {s.proof}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {h.how_faqs.length > 0 && (
        <section className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="text-3xl font-extrabold tracking-tight">Questions people ask</h2>
          <div className="mt-6 flex flex-col gap-3">
            {h.how_faqs.map((f, i) => (
              <details key={f.q + i} className="card group p-5 open:shadow-md">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-extrabold text-navy">
                  {f.q}
                  <span className="text-xl text-sea transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 py-14 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight">Ready when you are</h2>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/quote" className="btn-amber text-base">
              Price a vehicle now
            </Link>
            <Link href="/cargo" className="btn border border-white/30 text-base text-white hover:bg-white/10">
              Send a cargo enquiry
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
