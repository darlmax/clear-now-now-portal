import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, dateTime, ngn, nowMs } from "@/lib/format";
import { SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Staff · Saved quotes" };

const SHOWS = [
  ["held", "Still held"],
  ["expired", "Hold date passed"],
  ["all", "All not booked"],
] as const;

/**
 * Saved quotes that were never booked: the warm leads. Quotes are only stored when the
 * client saves, shares or taps Book, so a quote seen and left is not here.
 */
export default async function SavedQuotesAdmin({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = "held" } = await searchParams;
  await requirePerm("shipments.view", "/admin/quotes");
  const [quotes, ships, profiles] = await Promise.all([db.list("quotes", { order: ["created_at", "desc"], limit: 1000 }), db.list("shipments"), db.list("profiles")]);
  const booked = new Set(ships.map((s) => s.quote_id));
  const now = nowMs();
  const open = quotes.filter((q) => !booked.has(q.id) && !q.cargo_enquiry_id);
  const held = (q: (typeof open)[number]) => new Date(q.expires_at).getTime() >= now;
  const list = show === "expired" ? open.filter((q) => !held(q)) : show === "all" ? open : open.filter(held);
  const count = { held: open.filter(held).length, expired: open.filter((q) => !held(q)).length, all: open.length };
  const withContact = open.filter((q) => q.user_id || q.followup_email).length;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Saved quotes not booked</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Quotes a client saved, shared or started to book, but has not booked yet. Contact details show when the client has an account or asked for reminders. {withContact} of {open.length} have a way to reach them.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {SHOWS.map(([k, l]) => (
          <Link key={k} href={`/admin/quotes?show=${k}`} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${show === k ? "bg-navy text-white" : "bg-mist text-navy"}`}>
            {l} ({count[k]})
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="card mt-5 p-6 text-center text-ink-2">No saved quotes here.</p>}
      <ul className="mt-5 flex flex-col gap-3">
        {list.map((q) => {
          const p = q.user_id ? profiles.find((x) => x.id === q.user_id) : null;
          const email = p?.email || q.followup_email || "";
          const phone = p?.phone || "";
          const wa = phone.replace(/[^\d]/g, "");
          const i = q.input;
          return (
            <li key={q.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-extrabold">
                    {i.year || ""} {i.make} {i.model}
                    <span className="ml-2 text-sm font-semibold text-ink-2">{ngn(q.total_ngn)}</span>
                  </p>
                  <p className="text-sm text-ink-2">
                    {SERVICE_LABEL[i.service]} · {i.method === "roro" ? "RoRo" : "Container"} · price paid US${(i.price_paid_usd || 0).toLocaleString()}
                    {q.indicative ? " · indicative" : ""}
                  </p>
                  <p className="text-xs text-ink-2">
                    <Link href={`/quote/${q.ref}`} className="font-bold text-sea underline">
                      {q.ref}
                    </Link>{" "}
                    · made {dateTime(q.created_at)} · {held(q) ? `held until ${date(q.expires_at)}` : `hold date passed ${date(q.expires_at)}`}
                    {q.source ? ` · heard via ${q.source}` : ""}
                  </p>
                </div>
                <div className="text-right text-sm">
                  {p && <p className="font-bold">{p.full_name}</p>}
                  {email ? (
                    <a href={`mailto:${email}?subject=${encodeURIComponent(`Your Clear Now Now quote ${q.ref}`)}`} className="block font-bold text-sea underline">
                      {email}
                    </a>
                  ) : (
                    <p className="text-ink-2">No contact given</p>
                  )}
                  {phone && (
                    <p>
                      <a href={`tel:${phone}`} className="font-bold text-sea underline">
                        {phone}
                      </a>
                      {wa && (
                        <>
                          {" · "}
                          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="font-bold text-sea underline">
                            WhatsApp
                          </a>
                        </>
                      )}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-ink-2">
                    {q.followup_opt_in ? `Reminders on (${q.followups_sent ?? 0} of 2 sent)` : p ? "Has an account" : q.followup_email ? "Reminders stopped" : ""}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
