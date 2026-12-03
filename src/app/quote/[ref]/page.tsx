import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/CopyLink";
import { QuoteBreakdown } from "@/components/QuoteBreakdown";
import { db } from "@/lib/db";
import { date } from "@/lib/format";
import { SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Saved quote" };

export default async function SavedQuote({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { ref } = await params;
  const { saved } = await searchParams;
  const q = await db.get("quotes", { ref });
  if (!q) notFound();
  const expired = new Date(q.expires_at) < new Date();
  const booked = await db.get("shipments", { quote_id: q.id });
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {saved && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Quote saved. Send this page&apos;s link to family or friends.</p>}
      <p className="label-muted">Quote {q.ref}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
        {q.input.year} {q.input.make} {q.input.model}
      </h1>
      <p className="mt-1 text-ink-2">
        {SERVICE_LABEL[q.input.service]} · {q.input.method === "roro" ? "RoRo" : "Container"} · pickup ZIP {q.input.pickup_zip} via {q.us_port}
      </p>
      <div className="mt-6">
        <QuoteBreakdown lines={q.lines} total={q.total_ngn} low={q.low_ngn} high={q.high_ngn} fx={q.fx_rate} expires={date(q.expires_at)} />
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {booked ? (
          <Link className="btn-navy" href={`/shipments/${booked.id}`}>
            Already booked · track it
          </Link>
        ) : expired ? (
          <Link className="btn-amber" href="/quote">
            Quote expired · get a new price
          </Link>
        ) : (
          <Link className="btn-amber" href={`/book/${q.ref}`}>
            Book this quote
          </Link>
        )}
        <CopyLink />
      </div>
    </div>
  );
}
