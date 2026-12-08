import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/CopyLink";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { QuoteBreakdown } from "@/components/QuoteBreakdown";
import { QuoteFollowup } from "@/components/QuoteFollowup";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, dateTime } from "@/lib/format";
import { getConfig } from "@/lib/settings";
import { quoteText, serviceWording } from "@/lib/wording";
import { isClearing, SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Saved quote", robots: { index: false } };

const CONDITION: Record<string, string> = { runs: "Starts and drives", non_running: "Doesn't run", accident: "Accident damaged", unknown: "Condition not known" };
const TITLE: Record<string, string> = { clean: "Clean title", salvage: "Salvage title", rebuilt: "Rebuilt title", pending: "Title not received" };

export default async function SavedQuote({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { ref } = await params;
  const { saved } = await searchParams;
  const q = await db.get("quotes", { ref });
  if (!q) notFound();
  const [booked, company, policies, qt, words, me] = await Promise.all([db.get("shipments", { quote_id: q.id }), getConfig("company"), getConfig("policies"), quoteText(), serviceWording(), getUser()]);
  const expired = new Date(q.expires_at) < new Date();
  const i = q.input;
  const clearing = isClearing(i.service);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12 print:max-w-none print:py-0">
      {saved && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green print:hidden">Quote saved. Share this page&apos;s link, or print it or save it as a PDF.</p>}
      <div className="hidden items-start justify-between print:flex">
        <Logo />
        <p className="text-right text-xs">
          {company.legal_name}
          <br />
          {company.address} · {company.phone}
        </p>
      </div>
      <p className="label-muted">
        Quote {q.ref} · made {dateTime(q.created_at)}
      </p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
        {i.year} {i.make} {i.model}
      </h1>
      <p className="mt-1 text-ink-2">
        {SERVICE_LABEL[i.service]} · {i.method === "roro" ? "RoRo" : "Container"} · {clearing ? `B/L ${i.bl_number || "not given"}${i.terminal ? ` · ${i.terminal}` : ""}` : `pickup ZIP ${i.pickup_zip} via ${q.us_port}`}
      </p>
      <p className="mt-1 text-xs text-ink-2">
        {i.manufacture_year ? `Made ${i.manufacture_month ? `${i.manufacture_month}/` : ""}${i.manufacture_year} · ` : ""}
        {i.engine_cc ? `${i.engine_cc} cc ${i.fuel} · ` : ""}
        {CONDITION[i.condition] ?? ""} · {TITLE[i.title_status] ?? ""} · price paid US${i.price_paid_usd.toLocaleString()}
      </p>
      {expired && !booked && <p className="mt-4 rounded-xl bg-amber/15 px-4 py-3 text-sm font-semibold">This quote&apos;s hold date has passed. Rates may have moved: get a new price before booking.</p>}
      <div className="mt-6">
        <QuoteBreakdown
          lines={q.lines}
          total={q.total_ngn}
          low={q.low_ngn}
          high={q.high_ngn}
          fx={q.fx_rate}
          fxSnap={q.fx_snapshot}
          fxDate={date(q.created_at)}
          expires={date(q.expires_at)}
          service={i.service}
          indicative={q.indicative}
          warnings={q.warnings ?? []}
          review={q.review ?? []}
          version={q.rate_version}
          disclaimers={qt.disclaimers}
          payNames={words.payNames[i.service]}
        />
      </div>
      <p className="mt-4 text-xs text-ink-2">{policies.fx_after_hold}</p>
      <div className="mt-5 grid gap-2 sm:grid-cols-3 print:hidden">
        {booked ? (
          <Link className="btn-navy" href={`/shipments/${booked.id}`}>
            Already booked · track it
          </Link>
        ) : expired ? (
          <Link className="btn-amber" href={`/quote?service=${i.service}`}>
            Get a new price
          </Link>
        ) : (
          <Link className="btn-amber" href={`/book/${q.ref}`}>
            Book this quote
          </Link>
        )}
        <CopyLink />
        <PrintButton />
      </div>
      {!booked && !expired && <QuoteFollowup refCode={q.ref} on={!!q.followup_opt_in} signedIn={!!me} />}
    </div>
  );
}
