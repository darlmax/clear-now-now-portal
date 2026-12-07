import Link from "next/link";
import { HeroImagery } from "@/components/HeroImagery";
import { getConfig, TBC } from "@/lib/settings";
import { stagesFor } from "@/lib/stages";

const SERVICES = [
  { title: "Full service", sub: "Ship, clear and deliver to your doorstep.", href: "/quote?service=full", items: ["Pickup with photos and condition report", "Form M registered before shipping", "PAAR, duty and Customs release", "Door delivery with signed handover"] },
  { title: "Shipping only", sub: "From the US seller to the Lagos port.", href: "/quote?service=ship_only", items: ["US towing and export filing", "RoRo or container booking", "Marine insurance", "Original papers handed over in Lagos"] },
  { title: "Clearing only", sub: "Already shipped your vehicle? We handle Customs and the port.", href: "/quote?service=clear_only", items: ["Bill of lading checked by our licensed agent", "PAAR and duty paid to Customs", "Examination and release", "Released to you at the port"] },
  { title: "Clearing and delivery", sub: "From the Nigerian port to your doorstep.", href: "/quote?service=clear_deliver", items: ["Everything in Clearing only", "Gate-out with driver details", "Door delivery in Lagos and Ogun", "Full paper pack for registration"] },
];

const TILES: [string, string, string, string][] = [
  ["Ship my car", "USA to Nigeria", "/quote?service=ship_only", "🚗"],
  ["Clear my car", "Already shipped", "/quote?service=clear_only", "📋"],
  ["Ship a container", "International freight", "/cargo?service=ship_and_clear", "📦"],
  ["Clear a container", "Customs and port clearance", "/cargo?service=clear_only", "🛃"],
  ["Ship, clear and deliver", "Complete door-to-door service", "/quote?service=full", "🚚"],
];

const PROMISES = [
  ["Price in a minute", "An itemised estimate for the whole journey before you book, showing what goes to Customs, suppliers and us. No account needed."],
  ["Proof at every stage", "A stage turns green only when its receipt, photo or document is in your portal."],
  ["Pay in four stages", "Each bill is tied to a real amount and comes with its official receipt. Duty is paid to Customs through the bank."],
  ["Papers ready before arrival", "Form M is registered before your car ships and the PAAR is worked on while it is at sea, so clearing can start when it lands."],
];

export default async function Home() {
  const [company, testimonials] = await Promise.all([getConfig("company"), getConfig("testimonials")]);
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
            <p className="wordmark text-lg text-green-2">CLEAR NOW NOW</p>
            <p className="mt-1 font-display text-sm font-medium tracking-[0.2em] text-green-2 italic">SHIP · CLEAR · DELIVER</p>
            <h1 className="mt-3 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">Your cargo. Your money. Your peace of mind.</h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              Ship and clear your vehicles and containers with confidence. Transparent pricing, verified receipts and tracking from pickup to delivery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="btn-amber text-base">
                Get an instant quote
              </Link>
              <Link href="/login" className="btn border border-white/25 text-base text-white hover:bg-white/10">
                Track my shipment
              </Link>
            </div>
            <p className="mt-4 text-sm text-white/60">No hidden charges. Any extra charge comes with the official document, and you approve it first.</p>
          </div>
          <HeroImagery />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="text-3xl font-extrabold tracking-tight">What would you like us to handle?</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {TILES.map(([title, sub, href, icon], i) => (
            <Link
              key={title}
              href={href}
              className={`card flex flex-col items-center gap-1.5 p-5 text-center transition hover:border-green hover:ring-2 hover:ring-green/20 ${i === TILES.length - 1 ? "col-span-2 lg:col-span-1" : ""}`}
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
        <h2 className="text-2xl font-extrabold tracking-tight">Car services compared</h2>
        <p className="mt-2 max-w-2xl text-ink-2">Take the full package, or only the part you need. Each service lists exactly what is included and what isn&apos;t.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <Link key={s.title} href={s.href} className="card flex flex-col p-6 transition hover:border-green hover:ring-2 hover:ring-green/20">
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
          <p>
            <b>Containers and commercial cargo</b> (20ft, 40ft or shared): priced by our licensed agent after checking the goods, HS code and permits.
          </p>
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
            <h2 className="text-3xl font-extrabold tracking-tight">You see every stage</h2>
            <p className="mt-2 text-ink-2">
              Every step from booking to your door, each with its proof, updated by our team as it happens. You get SMS and email at each step, and WhatsApp if you choose.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {PROMISES.map(([t, d]) => (
                <div key={t} className="card p-4">
                  <p className="font-extrabold">{t}</p>
                  <p className="mt-1 text-sm text-ink-2">{d}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-2">Timelines are targets, not guarantees: Customs, the shipping line and the terminal set their own pace. If anything is delayed, your portal shows why, who is responsible and the new date.</p>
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
        <h2 className="text-3xl font-extrabold tracking-tight">Who you are dealing with</h2>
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
          <h2 className="text-3xl font-extrabold tracking-tight">What our clients say</h2>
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
          <h2 className="text-3xl font-extrabold tracking-tight">What will your car cost, door to door?</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink-2">Left-hand drive and within the age limit. Enter the VIN or the make and model to see your itemised price.</p>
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
