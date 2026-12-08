import { fileTitle } from "@/lib/file-title";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { resendVerifyAction } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { stagesFor, stageTitle } from "@/lib/stages";
import { RouteMap } from "@/components/RouteMap";
import { BASE_PATH } from "@/lib/links";
import {
  PHASE_LABEL,
  PHASE_TONE,
  phaseOf,
  routePosition,
  type Phase,
} from "@/lib/phase";

const PHASES: Phase[] = ["booked", "in_transit", "at_port", "delivered"];

export const metadata = { title: "My shipments" };

export default async function Dashboard() {
  const user = await requireUser("/dashboard");
  if (isStaff(user.role)) redirect("/admin");
  const [ships, quotes, payments] = await Promise.all([
    db.list("shipments", {
      where: { user_id: user.id },
      order: ["created_at", "desc"],
    }),
    db.list("quotes", {
      where: { user_id: user.id },
      order: ["created_at", "desc"],
    }),
    db
      .list("payments")
      .then((ps) =>
        ps.filter((p) => p.status === "due" || p.status === "awaiting_client"),
      ),
  ]);
  const bookedQuoteIds = new Set(ships.map((s) => s.quote_id));
  const openQuotes = quotes.filter((q) => !bookedQuoteIds.has(q.id));
  const open = ships.filter(
    (s) => s.status !== "completed" && s.status !== "cancelled",
  );
  const mine = new Set(ships.map((s) => s.id));
  const dueAll = payments.filter((p) => mine.has(p.shipment_id));
  const bulk = user.account_type !== "individual" || ships.length > 3;
  const byPhase = PHASES.map((ph) => ({
    ph,
    n: open.filter((s) => phaseOf(s).phase === ph).length,
  }));
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-muted">Welcome, {user.full_name.split(" ")[0]}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
            My shipments
          </h1>
        </div>
        <Link href="/quote" className="btn-primary">
          New quote
        </Link>
      </div>
      {bulk && ships.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-4">
            <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
              Open files
            </p>
            <p className="mt-1 text-2xl font-extrabold text-navy">
              {open.length}
            </p>
            <p className="text-xs text-ink-2">
              {ships.length - open.length} finished
            </p>
          </div>
          {byPhase
            .filter((x) => x.ph !== "booked")
            .map((x) => (
              <div key={x.ph} className="card p-4">
                <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
                  {PHASE_LABEL[x.ph]}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-navy">{x.n}</p>
              </div>
            ))}
          <div
            className={`card col-span-2 p-4 sm:col-span-4 ${dueAll.length ? "border-amber" : ""}`}
          >
            <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
              To pay now
            </p>
            <p className="mt-1 text-2xl font-extrabold text-navy">
              {ngn(dueAll.reduce((t, p) => t + p.amount_ngn, 0))}
            </p>
            <p className="text-xs text-ink-2">
              {dueAll.length
                ? `${dueAll.length} bill(s) across your files`
                : "Nothing due"}
            </p>
          </div>
        </div>
      )}
      {open.length > 0 && (
        <div className="mt-6">
          <RouteMap
            title={
              open.length === 1
                ? "Where your shipment is"
                : "Where your shipments are"
            }
            dots={open.map((s) => ({
              id: s.id,
              label: s.ref,
              sub: PHASE_LABEL[phaseOf(s).phase],
              href: `${BASE_PATH}/shipments/${s.id}`,
              pos: routePosition(s),
              tone: s.status === "issue" ? "warn" : undefined,
            }))}
          />
        </div>
      )}
      {bulk && ships.length > 3 && (
        <div className="card mt-6 overflow-x-auto p-4">
          <h2 className="text-lg font-extrabold">All files</h2>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 uppercase">
                <th className="py-2">File</th>
                <th>What</th>
                <th>Status</th>
                <th>Progress</th>
                <th className="text-right">Due</th>
              </tr>
            </thead>
            <tbody>
              {ships.map((s) => {
                const ph = phaseOf(s);
                const due = payments
                  .filter((p) => p.shipment_id === s.id)
                  .reduce((t, p) => t + p.amount_ngn, 0);
                return (
                  <tr key={s.id} className="border-t border-line">
                    <td className="py-2">
                      <Link
                        href={`/shipments/${s.id}`}
                        className="font-bold text-sea underline"
                      >
                        {s.ref}
                      </Link>
                    </td>
                    <td>{fileTitle(s)}</td>
                    <td>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.status === "issue" ? "bg-amber text-navy" : PHASE_TONE[ph.phase]}`}
                      >
                        {s.status === "issue" ? "Issue" : PHASE_LABEL[ph.phase]}
                      </span>
                    </td>
                    <td className="min-w-24">
                      <div className="h-1.5 overflow-hidden rounded-full bg-mist">
                        <div
                          className="h-full rounded-full bg-green"
                          style={{ width: `${ph.pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="text-right font-bold">
                      {due ? ngn(due) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!user.email_verified_at && (
        <form
          action={resendVerifyAction}
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber/15 px-4 py-3 text-sm"
        >
          <span>
            Please confirm your email address: we sent you a link when you
            signed up.
          </span>
          <button className="btn-ghost !py-1.5 text-xs">
            Send the link again
          </button>
        </form>
      )}
      <div className="mt-6 flex flex-col gap-3">
        {ships.length === 0 && (
          <p className="card p-6 text-ink-2">
            Nothing yet. Get an instant quote and book it to open your first
            file.
          </p>
        )}
        {ships.map((s) => {
          const total = stagesFor(s.service, s.cargo).length;
          const due = payments.filter((p) => p.shipment_id === s.id);
          return (
            <Link
              key={s.id}
              href={`/shipments/${s.id}`}
              className="card block p-5 transition hover:border-sea"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">{s.ref}</p>
                  <p className="text-lg font-extrabold">{fileTitle(s)}</p>
                </div>
                {due.length > 0 && (
                  <span className="rounded-full bg-amber px-3 py-1 text-xs font-extrabold">
                    {due[0].status === "awaiting_client"
                      ? "Charge to approve"
                      : "Payment due"}{" "}
                    · {ngn(due[0].amount_ngn)}
                  </span>
                )}
                {s.status === "issue" ? (
                  <span className="rounded-full bg-amber/20 px-3 py-1 text-xs font-extrabold">
                    Issue raised
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${PHASE_TONE[phaseOf(s).phase]}`}
                  >
                    {PHASE_LABEL[phaseOf(s).phase]}
                  </span>
                )}
              </div>
              <p className="mt-2 font-bold text-green">
                {stageTitle(s.service, s.current_stage, s.cargo)}
              </p>
              <p className="text-sm text-ink-2">
                Stage {s.current_stage} of {total} · updated{" "}
                {date(s.updated_at)}
              </p>
              <PhaseBar s={s} />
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
                <Link
                  href={`/quote/${q.ref}`}
                  className="card flex flex-wrap items-center justify-between gap-2 p-4 hover:border-sea"
                >
                  <span>
                    <b>
                      {q.input.year} {q.input.make} {q.input.model}
                    </b>
                    <span className="block text-xs text-ink-2">
                      {q.ref} ·{" "}
                      {new Date(q.expires_at) < new Date()
                        ? "expired"
                        : `held until ${date(q.expires_at)}`}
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

/** Ordered, in transit, at the port, delivered: four steps with the current one lit. */
function PhaseBar({ s }: { s: Parameters<typeof phaseOf>[0] }) {
  const { phase, pct } = phaseOf(s);
  const idx = PHASES.indexOf(phase);
  return (
    <div className="mt-3">
      <div className="h-1.5 overflow-hidden rounded-full bg-mist">
        <div
          className="h-full rounded-full bg-green"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 grid grid-cols-4 text-[11px] font-bold">
        {PHASES.map((p, i) => (
          <span
            key={p}
            className={`${i <= idx ? "text-green" : "text-ink-2"} ${i === 3 ? "text-right" : i > 0 ? "text-center" : ""}`}
          >
            {PHASE_LABEL[p]}
          </span>
        ))}
      </div>
    </div>
  );
}
