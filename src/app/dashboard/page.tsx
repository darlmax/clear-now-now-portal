import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { stagesFor, stageTitle } from "@/lib/stages";

export const metadata = { title: "My cars" };

export default async function Dashboard() {
  const user = await requireUser("/dashboard");
  const [ships, quotes, payments] = await Promise.all([
    db.list("shipments", { where: { user_id: user.id }, order: ["created_at", "desc"] }),
    db.list("quotes", { where: { user_id: user.id }, order: ["created_at", "desc"] }),
    db.list("payments", { where: { status: "due" } }),
  ]);
  const bookedQuoteIds = new Set(ships.map((s) => s.quote_id));
  const openQuotes = quotes.filter((q) => !bookedQuoteIds.has(q.id));
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-muted">Welcome, {user.full_name.split(" ")[0]}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">My cars</h1>
        </div>
        <Link href="/quote" className="btn-primary">
          New instant quote
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {ships.length === 0 && <p className="card p-6 text-ink-2">No cars yet. Get an instant quote and book it to open your first file.</p>}
        {ships.map((s) => {
          const total = stagesFor(s.service).length;
          const due = payments.filter((p) => p.shipment_id === s.id);
          return (
            <Link key={s.id} href={`/shipments/${s.id}`} className="card block p-5 transition hover:border-sea">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">{s.ref}</p>
                  <p className="text-lg font-extrabold">
                    {s.vehicle.year} {s.vehicle.make} {s.vehicle.model}
                  </p>
                </div>
                {due.length > 0 && <span className="rounded-full bg-amber px-3 py-1 text-xs font-extrabold">Payment due · {ngn(due[0].amount_ngn)}</span>}
                {s.status === "issue" && <span className="rounded-full bg-amber/20 px-3 py-1 text-xs font-extrabold">Issue raised</span>}
              </div>
              <p className="mt-2 font-bold text-green">{stageTitle(s.service, s.current_stage)}</p>
              <p className="text-sm text-ink-2">
                Stage {s.current_stage} of {total} · updated {date(s.updated_at)}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist">
                <div className="h-full rounded-full bg-green" style={{ width: `${(s.current_stage / total) * 100}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      {openQuotes.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-extrabold">Saved quotes</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {openQuotes.map((q) => (
              <li key={q.id}>
                <Link href={`/quote/${q.ref}`} className="card flex flex-wrap items-center justify-between gap-2 p-4 hover:border-sea">
                  <span>
                    <b>
                      {q.input.year} {q.input.make} {q.input.model}
                    </b>
                    <span className="block text-xs text-ink-2">
                      {q.ref} · {new Date(q.expires_at) < new Date() ? "expired" : `held until ${date(q.expires_at)}`}
                    </span>
                  </span>
                  <span className="font-extrabold">{ngn(q.total_ngn)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
