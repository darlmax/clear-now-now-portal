import { QuoteForm } from "@/components/QuoteForm";
import { db } from "@/lib/db";
import { getRateBook } from "@/lib/portal";

export const metadata = { title: "Instant quote" };

export default async function QuotePage() {
  const zones = await db.list("delivery_zones", { order: ["sort", "asc"] });
  const { settings } = await getRateBook();
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: (settings.max_age_years ?? 12) + 4 }, (_, i) => thisYear + 1 - i);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <p className="label-muted">Instant quote</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Your car, door to door, priced in a minute</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        Tell us about the car you bought in the US. You&apos;ll see one estimated price for shipping, clearing and delivery, line by line.
      </p>
      <div className="mt-8">
        <QuoteForm zones={zones} years={years} />
      </div>
    </div>
  );
}
