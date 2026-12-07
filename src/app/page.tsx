import Link from "next/link";
import { HeroImagery } from "@/components/HeroImagery";
import { getConfig, TBC } from "@/lib/settings";
import { stagesFor } from "@/lib/stages";
import { homepageText } from "@/lib/wording";

export default async function Home() {
  const [company, testimonials, h] = await Promise.all([getConfig("company"), getConfig("testimonials"), homepageText()]);
  const trust = [
    ["Licensed customs agent", company.agent_name !== TBC ? `${company.agent_name}, licence ${company.agent_licence}` : "Named in your agreement"],
    ["Registered company", company.cac_number !== TBC ? `CAC ${company.cac_number}` : "CAC number shown once registered"],
    ["Marine insurance", company.insurance_summary !== TBC ? company.insurance_summary : "On every shipped car, details on your quote"],
    ["Office", company.address !== TBC ? company.address : "Lagos office address coming soon"],
  ];
  const full = stagesFor("full");
  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="wordmark text-lg text-green-2">{h.kicker}</p>
            <p className="mt-1 font-display text-sm font-medium tracking-[0.2em] text-green-2 italic">{h.tagline}</p>
            <h1 className="mt-3 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">{h.headline}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">{h.subline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="btn-amber text-base">
                {h.cta_quote}
              </Link>
              <Link href="/login" className="btn border border-white/25 text-base text-white hover:bg-white/10">
                {h.cta_track}
              </Link>
            </div>
            <p className="mt-4 text-sm text-white/60">{h.hero_note}</p>
            <Link href="/app" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-green-2 hover:underline">
              <span aria-hidden>📱</span> Get the app on your phone
            </Link>
          </div>
          <HeroImagery uploaded={h.images} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="text-3xl font-extrabold tracking-tight">{h.tiles_heading}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {h.tiles.map(({ title, sub, link: href, icon }, i) => (
            <Link
              key={title}
              href={href}
              className={`card flex flex-col items-center gap-1.5 p-5 text-center transition hover:border-green hover:ring-2 hover:ring-green/20 ${i === h.tiles.length - 1 && h.tiles.length % 2 === 1 ? "col-span-2 lg:col-span-1" : ""}`}
            >
              <span className="text-3xl" aria-hidden>
                {icon}
              </span>
              <span className="font-extrabold text-navy">{title}</span>
              <span className="text-xs text-ink-2">{sub}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-extrabold tracking-tight">{h.services_heading}</h2>
        <p className="mt-2 max-w-2xl text-ink-2">{h.services_intro}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {h.service_cards.map((s) => (
            <Link key={s.title} href={s.link} className="card flex flex-col p-6 transition hover:border-green hover:ring-2 hover:ring-green/20">
              <p className="text-lg font-extrabold text-navy">{s.title}</p>
              <p className="mt-1 text-sm text-ink-2">{s.sub}</p>
              <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
                {s.items.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-green" />
                    {i}
                  </li>
                ))}
              </ul>
              <span className="mt-4 text-sm font-bold text-sea">Get a price →</span>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-mist px-5 py-4 text-sm">
          <p>{h.cargo_strip}</p>
          <Link href="/cargo" className="btn-ghost !py-2">
            Send a cargo enquiry
          </Link>
        </div>
        <p className="mt-3 text-sm">
          <Link href="/services" className="font-bold text-sea underline">
            What each service includes and excludes
          </Link>
        </p>
      </section>

      <section className="bg-mist">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">{h.stages_heading}</h2>
            <p className="mt-2 text-ink-2">{h.stages_text}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {h.promises.map(({ title: t, text: d }) => (
                <div key={t} className="card p-4">
                  <p className="font-extrabold">{t}</p>
                  <p className="mt-1 text-sm text-ink-2">{d}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-2">{h.targets_note}</p>
          </div>
          <ol className="card grid grid-cols-1 gap-x-6 p-5 text-sm sm:grid-cols-2">
            {full.map((s) => (
              <li key={s.no} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-extrabold text-white">{s.no}</span>
                {s.title}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-extrabold tracking-tight">{h.trust_heading}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trust.map(([t, d]) => (
            <div key={t} className="card p-5">
              <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">{t}</p>
              <p className="mt-1 font-semibold">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm">
          <Link href="/about" className="font-bold text-sea underline">
            About us and how to reach us
          </Link>
        </p>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-14">
          <h2 className="text-3xl font-extrabold tracking-tight">{h.reviews_heading}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.name + t.quote.slice(0, 20)} className="card p-5">
                <blockquote className="text-sm">&ldquo;{t.quote}&rdquo;</blockquote>
                <figcaption className="mt-3 text-xs font-bold text-ink-2">
                  {t.name}
                  {t.detail && ` · ${t.detail}`}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="bg-mist">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight">{h.cta_heading}</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink-2">{h.cta_text}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/quote" className="btn-primary text-base">
              Get my instant quote
            </Link>
            <Link href="/quote/find" className="btn-ghost text-base">
              Find a saved quote
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
