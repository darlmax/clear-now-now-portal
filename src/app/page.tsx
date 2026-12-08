import Link from "next/link";
import { HeroImagery } from "@/components/HeroImagery";
import { HeroPhotos } from "@/components/HeroPhotos";
import { HeroScene } from "@/components/HeroScene";
import { Journey, TrackingCard } from "@/components/HomeGraphics";
import { Reveal } from "@/components/Reveal";
import { BASE_PATH } from "@/lib/links";
import { getConfig, TBC } from "@/lib/settings";
import { stagesFor } from "@/lib/stages";
import { homepageText } from "@/lib/wording";

const BUILTIN_TILE = [
  "tow-truck",
  "roro-deck",
  "ship-at-sea",
  "terminal-night",
  "port-dusk",
];
const HERO_SET = new Set(["port-dusk", "terminal-night", "ship-berth-dusk"]);
function tilePhoto(photo: string | undefined, i: number) {
  const p = (photo ?? "").trim();
  if (/^https:\/\//.test(p)) return p;
  const name = p.startsWith("builtin:")
    ? p.slice(8)
    : BUILTIN_TILE[i % BUILTIN_TILE.length];
  return HERO_SET.has(name)
    ? `${BASE_PATH}/images/hero/${name}-800.webp`
    : `${BASE_PATH}/images/band/${name}-640.webp`;
}

export default async function Home() {
  const [company, testimonials, h] = await Promise.all([
    getConfig("company"),
    getConfig("testimonials"),
    homepageText(),
  ]);
  const trust = [
    [
      "Licensed customs agent",
      company.agent_name !== TBC
        ? `${company.agent_name}, licence ${company.agent_licence}`
        : "Named in your agreement",
    ],
    [
      "Registered company",
      company.cac_number !== TBC
        ? `CAC ${company.cac_number}`
        : "CAC number shown once registered",
    ],
    [
      "Marine insurance",
      company.insurance_summary !== TBC
        ? company.insurance_summary
        : "On every shipment we carry, details on your quote",
    ],
    [
      "Office",
      company.address !== TBC
        ? company.address
        : "Lagos office address coming soon",
    ],
  ];
  const full = stagesFor("full");
  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 -z-10" aria-hidden>
          <HeroScene />
          <HeroPhotos
            urls={[
              ...(h.images.hero
                ? [`${BASE_PATH}/site-images/${h.images.hero}`]
                : []),
              ...h.hero_photos.map((p) => p.url),
            ]}
          />
          <div className="absolute inset-0 bg-navy/60 lg:hidden" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-navy/90 via-navy/55 to-navy/10 lg:block" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-navy/70 to-transparent" />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-40 sm:pt-20 sm:pb-48 lg:min-h-[640px] lg:grid-cols-[1.25fr_1fr] lg:items-center lg:pb-28">
          <div>
            <p className="cnn-rise wordmark text-lg text-green-2">{h.kicker}</p>
            <p
              className="cnn-rise mt-1 font-display text-sm font-medium tracking-[0.2em] text-green-2 italic"
              style={{ animationDelay: ".1s" }}
            >
              {h.tagline}
            </p>
            <h1
              className="cnn-rise mt-3 text-4xl leading-[1.05] font-extrabold tracking-tight drop-shadow-lg sm:text-6xl"
              style={{ animationDelay: ".2s" }}
            >
              {h.headline}
            </h1>
            <p
              className="cnn-rise mt-5 max-w-xl text-lg text-white/85"
              style={{ animationDelay: ".35s" }}
            >
              {h.subline}
            </p>
            <div
              className="cnn-rise mt-8 flex flex-wrap gap-3"
              style={{ animationDelay: ".5s" }}
            >
              <Link
                href="/quote"
                className="btn-amber text-base shadow-lg shadow-amber/20"
              >
                {h.cta_quote}
              </Link>
              <Link
                href="/login"
                className="btn border border-white/30 bg-white/5 text-base text-white backdrop-blur hover:bg-white/15"
              >
                {h.cta_track}
              </Link>
            </div>
            <p
              className="cnn-rise mt-4 text-sm text-white/70"
              style={{ animationDelay: ".6s" }}
            >
              {h.hero_note}
            </p>
            <Link
              href="/how-it-works"
              className="cnn-rise mt-3 mr-5 inline-flex items-center gap-2 text-sm font-bold text-white hover:underline"
              style={{ animationDelay: ".65s" }}
            >
              How it works →
            </Link>
            <Link
              href="/app"
              className="cnn-rise mt-3 inline-flex items-center gap-2 text-sm font-bold text-green-2 hover:underline"
              style={{ animationDelay: ".7s" }}
            >
              <span aria-hidden>📱</span> Get the app on your phone
            </Link>
          </div>
          <div className="hidden justify-center sm:flex lg:justify-end">
            <TrackingCard stages={full} caption={h.card_caption} />
          </div>
        </div>
      </section>

      {h.promises.length > 0 ? (
        <section className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
          <div
            className={`grid grid-cols-1 overflow-hidden rounded-3xl border border-line bg-white shadow-xl sm:grid-cols-2 ${h.promises.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
          >
            {h.promises.map((p, i) => (
              <Reveal
                key={p.title + i}
                delay={i * 90}
                className="border-line p-5 sm:p-6 [&:not(:last-child)]:border-b lg:[&:not(:last-child)]:border-r lg:[&:not(:last-child)]:border-b-0"
              >
                <p className="flex items-center gap-2 font-extrabold text-navy">
                  <span
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-green text-xs text-white"
                    aria-hidden
                  >
                    ✓
                  </span>
                  {p.title}
                </p>
                <p className="mt-1.5 text-sm text-ink-2">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </section>
      ) : (
        h.stats.length > 0 && (
          <section className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
            <div
              className={`grid grid-cols-2 overflow-hidden rounded-3xl border border-line bg-white shadow-xl ${h.stats.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
            >
              {h.stats.map((st, i) => (
                <Reveal
                  key={st.label + i}
                  delay={i * 90}
                  className="border-line p-5 text-center sm:p-6 [&:not(:last-child)]:border-r max-lg:[&:nth-child(2n)]:border-r-0 max-lg:[&:nth-child(-n+2)]:border-b"
                >
                  <p className="bg-gradient-to-r from-sea to-green bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-4xl">
                    {st.value}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ink-2 sm:text-sm">
                    {st.label}
                  </p>
                </Reveal>
              ))}
            </div>
          </section>
        )
      )}

      {h.journey.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-16">
          <Reveal className="text-center">
            <h2 className="text-3xl font-extrabold tracking-tight">
              {h.journey_heading}
            </h2>
            {h.journey_text && (
              <p className="mx-auto mt-2 max-w-2xl text-ink-2">
                {h.journey_text}
              </p>
            )}
            <Link
              href="/how-it-works"
              className="mt-3 inline-block text-sm font-bold text-sea hover:underline"
            >
              See how it works, step by step →
            </Link>
          </Reveal>
          <Reveal className="mt-10" delay={120}>
            <Journey steps={h.journey} />
          </Reveal>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="text-3xl font-extrabold tracking-tight">
          {h.tiles_heading}
        </h2>
        <Reveal className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {h.tiles.map(({ title, sub, link: href, icon, photo }, i) => (
            <Link
              key={title}
              href={href}
              className={`group relative isolate flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl bg-navy p-5 text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${i === h.tiles.length - 1 && h.tiles.length % 2 === 1 ? "sm:col-span-2 lg:col-span-1" : ""}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tilePhoto(photo, i)}
                alt=""
                loading="lazy"
                className="absolute inset-0 -z-10 size-full object-cover transition duration-500 group-hover:scale-105"
              />
              <span
                className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/60 to-navy/5"
                aria-hidden
              />
              <span className="text-2xl" aria-hidden>
                {icon}
              </span>
              <span className="mt-1 text-lg leading-tight font-extrabold">
                {title}
              </span>
              <span className="mt-0.5 text-xs text-white/80">{sub}</span>
              <span className="mt-3 text-xs font-bold text-green-2 group-hover:underline">
                Start →
              </span>
            </Link>
          ))}
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-extrabold tracking-tight">
          {h.services_heading}
        </h2>
        <p className="mt-2 max-w-2xl text-ink-2">{h.services_intro}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {h.service_cards.map((s) => (
            <Link
              key={s.title}
              href={s.link}
              className="card flex flex-col p-6 transition hover:border-green hover:ring-2 hover:ring-green/20"
            >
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
              <span className="mt-4 text-sm font-bold text-sea">
                Get a price →
              </span>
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
            <h2 className="text-3xl font-extrabold tracking-tight">
              {h.money_heading}
            </h2>
            <p className="mt-2 text-ink-2">{h.money_text}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {h.money_points.map(({ title: t, text: d }) => (
                <div key={t} className="card p-4">
                  <p className="font-extrabold">{t}</p>
                  <p className="mt-1 text-sm text-ink-2">{d}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-2">{h.targets_note}</p>
          </div>
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">
              {h.stages_heading}
            </h2>
            <p className="mt-2 mb-6 text-ink-2">{h.stages_text}</p>
            <ol className="card grid grid-cols-1 gap-x-6 p-5 text-sm sm:grid-cols-2">
              {full.map((s) => (
                <li
                  key={s.no}
                  className="flex items-center gap-3 border-b border-line py-2 last:border-0"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-extrabold text-white">
                    {s.no}
                  </span>
                  {s.title}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <Reveal>
            <p className="text-xs font-extrabold tracking-[0.2em] text-green-2 uppercase">
              {h.gallery_kicker}
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">
              {h.gallery_heading}
            </h2>
            <p className="mt-2 text-white/75">{h.gallery_text}</p>
            <Link
              href="/quote"
              className="btn-amber mt-6 inline-flex text-base"
            >
              {h.cta_quote}
            </Link>
          </Reveal>
          <Reveal delay={120}>
            <HeroImagery uploaded={h.images} />
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-extrabold tracking-tight">
          {h.trust_heading}
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trust.map(([t, d]) => (
            <div key={t} className="card p-5">
              <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
                {t}
              </p>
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
          <h2 className="text-3xl font-extrabold tracking-tight">
            {h.reviews_heading}
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.name + t.quote.slice(0, 20)} className="card p-5">
                <blockquote className="text-sm">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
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
          <h2 className="text-3xl font-extrabold tracking-tight">
            {h.cta_heading}
          </h2>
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
