import Link from "next/link";
import { QuoteForm } from "@/components/QuoteForm";
import { db } from "@/lib/db";
import { getRateBook } from "@/lib/portal";
import { getConfig } from "@/lib/settings";
import { quoteText, serviceWording } from "@/lib/wording";
import { ALL_SERVICES } from "@/lib/stages";
import type { Service } from "@/lib/types";

export const metadata = { title: "Instant quote" };

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const [zones, { settings }, pt, sailings, note, insurance, policies, text, words] = await Promise.all([
    db.list("delivery_zones", { order: ["sort", "asc"] }),
    getRateBook(),
    getConfig("port_times"),
    getConfig("sailings"),
    getConfig("consolidation_note"),
    getConfig("insurance"),
    getConfig("policies"),
    quoteText(),
    serviceWording(),
  ]);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: (settings.max_age_years ?? 12) + 4 }, (_, i) => thisYear + 1 - i);
  const initial = ALL_SERVICES.includes(service as Service) ? (service as Service) : undefined;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <p className="label-muted">Instant quote</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{text.heading}</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        {text.intro}{" "}
        <Link href="/quote/find" className="font-bold text-sea underline">
          Find a saved quote
        </Link>
      </p>
      <div className="mt-8">
        <QuoteForm
          zones={zones}
          years={years}
          initialService={initial}
          extras={{
            terminals: Object.keys(pt.terminals),
            sailings,
            consolidationNote: note,
            insurance: `${insurance.covers}. Insured value: ${insurance.insured_value}.`,
            holdPolicy: policies.fx_after_hold,
            text,
            ...words,
          }}
        />
      </div>
    </div>
  );
}
