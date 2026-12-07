import Link from "next/link";
import { getConfig } from "@/lib/settings";
import { ALL_SERVICES, payStagesFor, SERVICE_LABEL, stagesFor } from "@/lib/stages";

export const metadata = { title: "Services and what's included" };

export default async function ServicesPage() {
  const services = await getConfig("services");
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="label-muted">Services</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">What each service includes</h1>
      <p className="mt-2 max-w-2xl text-ink-2">Clear boundaries, so you know exactly what you pay us for and what is passed through at cost with receipts.</p>
      <div className="mt-8 flex flex-col gap-6">
        {ALL_SERVICES.map((s) => {
          const pay = payStagesFor(s);
          return (
            <section key={s} id={s} className="card scroll-mt-20 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="text-xl font-extrabold">{SERVICE_LABEL[s]}</h2>
                <Link href={`/quote?service=${s}`} className="btn-primary !py-2 text-sm">
                  Get a price
                </Link>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-extrabold text-green">Included</h3>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {services[s].included.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-danger">Not included</h3>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {services[s].excluded.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-bold text-sea">Stages and payments</summary>
                <ol className="mt-2 grid gap-1 sm:grid-cols-2">
                  {stagesFor(s).map((st) => (
                    <li key={st.key}>
                      <b>{st.no}.</b> {st.title}
                      {st.pay && <span className="ml-1 rounded bg-amber/30 px-1 text-[11px] font-bold">{pay[st.pay].title.split(" ·")[0]}</span>}
                    </li>
                  ))}
                </ol>
              </details>
            </section>
          );
        })}
      </div>
      <p className="mt-8 text-sm text-ink-2">
        Bringing in a container of goods? General cargo is quoted by hand:{" "}
        <Link href="/cargo" className="font-bold text-sea underline">
          send an enquiry
        </Link>
        .
      </p>
    </div>
  );
}
