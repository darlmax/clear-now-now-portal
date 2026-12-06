import Link from "next/link";
import { firmQuoteDecisionAction, payAction } from "@/app/actions/shipment";
import { date, dateTime, daysBetween, ngn } from "@/lib/format";
import { BASE_PATH, proofHref } from "@/lib/links";
import type { ShipmentBundle } from "@/lib/portal";
import { DOC_CHECKLIST, PAY_STAGES, SERVICE_LABEL, stagesFor } from "@/lib/stages";
import type { Profile, Shipment } from "@/lib/types";
import { DocUpload, MessageForm } from "./ShipmentClient";

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
      <path d="M5 10.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ShipmentHeader({ s, total }: { s: Shipment; total: number }) {
  const stage = stagesFor(s.service).find((x) => x.no === s.current_stage);
  const lastDone = s.current_stage === total && s.status === "completed";
  const clockDay = s.arrived_at && s.current_stage < 13 && s.service === "full" ? daysBetween(s.arrived_at, new Date()) : null;
  return (
    <div className="rounded-2xl bg-navy p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wider text-white/60">{s.ref}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {s.vehicle.year} {s.vehicle.make} {s.vehicle.model}
          </h1>
          <p className="mt-0.5 font-mono text-xs text-white/60">VIN {s.vehicle.vin}</p>
        </div>
        {s.status === "issue" && <span className="rounded-full bg-amber px-3 py-1 text-xs font-extrabold text-navy">Issue raised</span>}
        {lastDone && <span className="rounded-full bg-green-2 px-3 py-1 text-xs font-extrabold text-navy">Delivered</span>}
      </div>
      <p className="mt-4 text-xl font-extrabold text-green-2">{stage?.title}</p>
      <p className="text-sm text-white/75">
        Stage {s.current_stage} of {total}
        {s.terminal ? ` · ${s.terminal} terminal` : ""}
        {s.vessel ? ` · ${s.vessel}` : ""}
        {s.eta && s.current_stage < 9 ? ` · ETA ${date(s.eta)}` : ""}
      </p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-green-2" style={{ width: `${(s.current_stage / total) * 100}%` }} />
      </div>
      {clockDay !== null && (
        <p className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${clockDay > 20 ? "bg-amber text-navy" : "bg-white/10"}`}>
          Day {clockDay} of the 30-day Customs clearing window. Our target is out of port inside 14 days.
        </p>
      )}
    </div>
  );
}

export function PaymentsPanel({ b, canPay }: { b: ShipmentBundle; canPay: boolean }) {
  if (!b.payments.length) return null;
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-extrabold">Payments</h2>
      <ul className="flex flex-col gap-2">
        {b.payments.map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${p.status === "due" ? "border-amber bg-amber/10" : "border-line"}`}>
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink-2">{PAY_STAGES[p.pay_stage].title}</p>
              <p className="text-sm font-semibold">{p.label}</p>
              <p className="text-xs text-ink-2">{p.status === "paid" ? `Paid ${date(p.paid_at)}` : `Due by ${date(p.due_at)}`}</p>
            </div>
            <p className="mr-auto text-lg font-extrabold sm:mr-0">{ngn(p.amount_ngn)}</p>
            {p.status === "due" && canPay && (
              <form action={payAction}>
                <input type="hidden" name="payment_id" value={p.id} />
                <button className="btn-amber !py-2">Pay now</button>
              </form>
            )}
            {p.status === "paid" && (
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-green/10 px-2.5 py-1 text-xs font-bold text-green">Paid</span>
                <Link href={`/shipments/${p.shipment_id}/receipt/${p.id}`} className="text-xs font-bold text-sea underline">
                  Receipt
                </Link>
              </span>
            )}
          </li>
        ))}
      </ul>
      {canPay && <p className="mt-3 text-xs text-ink-2">Card, bank transfer or USSD through Paystack. Storage caused by late payment is charged to the client.</p>}
    </section>
  );
}

export function StageTimeline({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  const stages = stagesFor(s.service);
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-lg font-extrabold">Every stage, with proof</h2>
      <ol className="relative flex flex-col">
        {stages.map((st, i) => {
          const done = b.events.find((e) => e.stage === st.no && e.kind === "completed");
          const updates = b.events.filter((e) => e.stage === st.no && e.kind !== "completed");
          // current_stage is the last stage completed with proof; the next one is in progress.
          const current = !done && s.status !== "completed" && st.no === s.current_stage + 1;
          const last = i === stages.length - 1;
          return (
            <li key={st.no} className="relative flex gap-3 pb-5">
              {!last && <span className={`absolute top-7 left-[13px] h-[calc(100%-24px)] w-0.5 ${done ? "bg-green" : "bg-line"}`} />}
              <span
                className={`z-10 grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                  done ? "bg-green text-white" : current ? "bg-amber text-navy ring-4 ring-amber/25" : "border-2 border-line bg-white text-ink-2"
                }`}
              >
                {done ? <Check /> : st.no}
              </span>
              <div className="flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <p className={`font-bold ${!done && !current ? "text-ink-2" : ""}`}>{st.title}</p>
                  {st.pay && <span className="rounded bg-mist px-1.5 py-0.5 text-[11px] font-extrabold text-ink-2">PAY {st.pay}</span>}
                  {st.payNote && <span className="text-[11px] text-ink-2">{st.payNote}</span>}
                </div>
                {done ? (
                  <div className="mt-1 text-sm">
                    <p className="text-ink-2">{done.note}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-ink-2">{dateTime(done.created_at)}</span>
                      {done.proof_path && (
                        <a className="font-bold text-sea underline" href={proofHref(done.proof_path)!} target="_blank">
                          {done.proof_name ?? "Proof"}
                        </a>
                      )}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-ink-2">Proof: {st.proof}</p>
                )}
                {updates.map((u) => (
                  <div key={u.id} className={`mt-2 rounded-lg px-3 py-2 text-sm ${u.kind === "issue" ? "bg-amber/15" : "bg-mist"}`}>
                    <p>
                      <b>{u.kind === "issue" ? "Issue raised: " : "Update: "}</b>
                      {u.note}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-2">
                      {dateTime(u.created_at)}
                      {u.proof_path && (
                        <>
                          {" · "}
                          <a className="font-bold text-sea underline" href={proofHref(u.proof_path)!} target="_blank">
                            {u.proof_name}
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function QuoteVsActual({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  if (!b.quote || s.current_stage < 3) return null;
  const firm = s.firm_status === "accepted" && s.firm_lines;
  const rows = (firm ? s.firm_lines! : b.quote.lines).map((l) => ({ l, a: b.actuals.find((x) => x.line_key === l.key) }));
  const billed = rows.filter((r) => r.a);
  const diff = billed.reduce((acc, r) => acc + (r.a!.amount_ngn - r.l.ngn), 0);
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold">Quote vs actual</h2>
        <p className={`text-sm font-extrabold ${diff > 0 ? "text-danger" : "text-green"}`}>
          Running total {diff > 0 ? "+" : diff < 0 ? "−" : ""}
          {ngn(Math.abs(diff))}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-2">
              <th className="py-1.5 font-bold">Line</th>
              <th className="py-1.5 text-right font-bold">{firm ? "Firm quote" : "Quoted"}</th>
              <th className="py-1.5 text-right font-bold">Actual</th>
              <th className="py-1.5 text-right font-bold">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ l, a }) => (
              <tr key={l.key}>
                <td className="py-2 pr-2">{l.label}</td>
                <td className="py-2 text-right">{ngn(l.ngn)}</td>
                <td className={`py-2 text-right font-bold ${a ? (a.amount_ngn > l.ngn ? "text-danger" : "text-green") : "text-ink-2"}`}>{a ? ngn(a.amount_ngn) : "Pending"}</td>
                <td className="py-2 text-right">
                  {a?.receipt_path ? (
                    <a className="font-bold text-sea underline" href={proofHref(a.receipt_path)!} target="_blank">
                      View
                    </a>
                  ) : (
                    "–"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Documents({ s, b, canUpload }: { s: Shipment; b: ShipmentBundle; canUpload: boolean }) {
  return (
    <section className="card p-5">
      <h2 className="mb-1 text-lg font-extrabold">Documents</h2>
      <p className="mb-3 text-sm text-ink-2">We check these at stage 2. Clear photos or PDFs are fine.</p>
      <ul className="mb-4 flex flex-col gap-1.5 text-sm">
        {DOC_CHECKLIST.map((d) => {
          const have = b.documents.filter((x) => x.kind === d.kind);
          return (
            <li key={d.kind} className="flex items-start gap-2">
              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${have.length ? "bg-green text-white" : "border-2 border-line"}`}>{have.length ? <Check /> : null}</span>
              <span className="flex-1">
                {d.label}
                {have.map((h) => (
                  <a key={h.id} href={proofHref(h.path)!} target="_blank" className="ml-2 text-xs font-bold text-sea underline">
                    {h.name}
                  </a>
                ))}
              </span>
            </li>
          );
        })}
        {b.documents
          .filter((x) => x.kind === "other")
          .map((h) => (
            <li key={h.id} className="ml-7 text-xs">
              <a href={proofHref(h.path)!} target="_blank" className="font-bold text-sea underline">
                {h.name}
              </a>
            </li>
          ))}
      </ul>
      {canUpload && <DocUpload shipmentId={s.id} />}
    </section>
  );
}

export function Messages({ s, b, me }: { s: Shipment; b: ShipmentBundle; me: Profile }) {
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-extrabold">Messages</h2>
      <ul className="mb-3 flex max-h-96 flex-col gap-2 overflow-y-auto">
        {b.messages.length === 0 && <li className="text-sm text-ink-2">No messages yet. Ask us anything about your car.</li>}
        {b.messages.map((m) => {
          const mine = m.author_id === me.id;
          return (
            <li key={m.id} className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "self-end bg-navy text-white" : "self-start bg-mist"}`}>
              <p className={`text-[11px] font-bold ${mine ? "text-white/60" : "text-ink-2"}`}>
                {m.author_role === "admin" ? "Clear Now Now team" : m.author_name} · {dateTime(m.created_at)}
                {m.stage ? ` · stage ${m.stage}` : ""}
              </p>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </li>
          );
        })}
      </ul>
      <MessageForm shipmentId={s.id} stage={s.current_stage} />
    </section>
  );
}

export function Summary({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  return (
    <section className="card p-5 text-sm">
      <h2 className="mb-2 text-lg font-extrabold">File details</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt className="text-ink-2">Service</dt>
        <dd className="font-semibold">{SERVICE_LABEL[s.service]}</dd>
        <dt className="text-ink-2">Method</dt>
        <dd className="font-semibold">{s.method === "roro" ? "RoRo" : "Container"}</dd>
        <dt className="text-ink-2">Importer</dt>
        <dd className="font-semibold">{s.consignee_name}</dd>
        <dt className="text-ink-2">Deliver to</dt>
        <dd className="font-semibold">{s.delivery_address}</dd>
        {b.quote && (
          <>
            <dt className="text-ink-2">Quote</dt>
            <dd className="font-semibold">
              <a className="text-sea underline" href={`${BASE_PATH}/quote/${b.quote.ref}`}>
                {b.quote.ref}
              </a>{" "}
              · {ngn(b.quote.total_ngn)}
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}

/** Stage 3: the re-priced firm quote, shown to the client with accept / decline when it moved more than the threshold. */
export function FirmQuotePanel({ s, b, canDecide }: { s: Shipment; b: ShipmentBundle; canDecide: boolean }) {
  if (!b.quote || !s.firm_lines || s.firm_status === "none") return null;
  if (s.firm_status === "accepted" && s.current_stage >= 3) return null;
  const total = s.firm_total_ngn ?? 0;
  const pct = b.quote.total_ngn ? ((total - b.quote.total_ngn) / b.quote.total_ngn) * 100 : 0;
  const tone = s.firm_status === "awaiting_client" ? "border-amber ring-2 ring-amber/30" : s.firm_status === "declined" ? "border-danger" : "border-green";
  return (
    <section className={`card p-5 ${tone}`}>
      <h2 className="text-lg font-extrabold">Your firm quote</h2>
      <p className="mb-3 text-sm text-ink-2">
        We re-priced your file after checking your documents. {s.firm_status === "awaiting_client" && "The total moved more than 5% from your instant quote, so we need your OK before payment 1."}
        {s.firm_status === "accepted" && "Confirmed."}
        {s.firm_status === "declined" && "You declined this figure. Our team will contact you."}
      </p>
      {s.firm_note && <p className="mb-3 rounded-lg bg-mist px-3 py-2 text-sm">{s.firm_note}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-2">
              <th className="py-1.5 font-bold">Line</th>
              <th className="py-1.5 text-right font-bold">Instant quote</th>
              <th className="py-1.5 text-right font-bold">Firm quote</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {s.firm_lines.map((l) => {
              const was = b.quote!.lines.find((x) => x.key === l.key)?.ngn ?? 0;
              return (
                <tr key={l.key}>
                  <td className="py-2 pr-2">{l.label}</td>
                  <td className="py-2 text-right text-ink-2">{ngn(was)}</td>
                  <td className={`py-2 text-right font-bold ${l.ngn > was ? "text-danger" : l.ngn < was ? "text-green" : ""}`}>{ngn(l.ngn)}</td>
                </tr>
              );
            })}
            <tr className="font-extrabold">
              <td className="py-2">Total</td>
              <td className="py-2 text-right">{ngn(b.quote.total_ngn)}</td>
              <td className="py-2 text-right">
                {ngn(total)} <span className="text-xs">({pct >= 0 ? "+" : ""}{pct.toFixed(1)}%)</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {canDecide && s.firm_status === "awaiting_client" && (
        <form action={firmQuoteDecisionAction} className="mt-4 flex flex-wrap gap-2">
          <input type="hidden" name="shipment_id" value={s.id} />
          <button name="decision" value="accept" className="btn-primary">
            Accept firm quote
          </button>
          <button name="decision" value="decline" className="btn-ghost">
            Decline and talk to us
          </button>
        </form>
      )}
    </section>
  );
}
