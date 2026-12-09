import { Fragment } from "react";
import { fileTitle } from "@/lib/file-title";
import { RouteMap } from "@/components/RouteMap";
import { PHASE_LABEL, phaseOf, routePosition } from "@/lib/phase";
import { foreignOf, foreignTotals, money, rateText } from "@/lib/currency";
import Link from "next/link";
import { clientExtraDecisionAction } from "@/app/actions/finance";
import { firmQuoteDecisionAction, payAction } from "@/app/actions/shipment";
import { supportContact } from "@/lib/settings";
import { shipmentLedger } from "@/lib/finance";
import { date, dateTime, ngn } from "@/lib/format";
import { baselineLinesPure } from "@/lib/lines";
import type { ShipmentBundle } from "@/lib/portal";
import { paymentSchedule } from "@/lib/quote";
import { can, isStaff, ROLE_LABEL } from "@/lib/roles";
import type { PortTimes } from "@/lib/settings";
import {
  docChecklist,
  payStagesFor,
  SERVICE_LABEL,
  stagesFor,
} from "@/lib/stages";
import { fileHref } from "@/lib/storage";
import type { Profile, Shipment, StageEvent } from "@/lib/types";
import { estimatedFinish, portClock, whatsNext } from "@/lib/workflow";
import {
  DocReview,
  DocRowUpload,
  DocUpload,
  MessageForm,
} from "./ShipmentClient";

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
      <path
        d="M5 10.5l3 3 7-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const short = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Africa/Lagos",
      })
    : "";

export function ShipmentHeader({
  s,
  b,
  pt,
}: {
  s: Shipment;
  b: ShipmentBundle;
  pt: PortTimes;
}) {
  const stages = stagesFor(s.service, s.cargo);
  const total = stages.length;
  const stage = stages.find((x) => x.no === s.current_stage);
  const clock = portClock(s, pt);
  const finish = estimatedFinish(s, b);
  return (
    <div className="rounded-2xl bg-navy p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wider text-white/60">
            {s.ref} · {SERVICE_LABEL[s.service]}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {fileTitle(s)}
          </h1>
          <p className="mt-0.5 font-mono text-xs break-all text-white/60">
            {s.cargo
              ? `Container ${s.cargo.container_no || "number to follow"}`
              : `VIN ${s.vehicle.vin}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.status === "issue" && (
            <span className="rounded-full bg-amber px-3 py-1 text-xs font-extrabold text-navy">
              Issue raised
            </span>
          )}
          {s.delay_reason && (
            <span className="rounded-full bg-amber px-3 py-1 text-xs font-extrabold text-navy">
              Delayed
            </span>
          )}
          {s.status === "completed" && (
            <span className="rounded-full bg-green-2 px-3 py-1 text-xs font-extrabold text-navy">
              Completed
            </span>
          )}
        </div>
      </div>
      <p className="mt-4 text-xl font-extrabold text-green-2">{stage?.title}</p>
      <p className="text-sm text-white/75">
        Stage {s.current_stage} of {total} ·{" "}
        {Math.round((s.current_stage / total) * 100)}% complete
        {s.terminal ? ` · ${s.terminal} terminal` : ""}
        {s.vessel ? ` · ${s.vessel}` : ""}
        {s.eta && !s.arrived_at ? ` · ETA ${date(s.eta)}` : ""}
        {s.arrived_at ? ` · arrived ${date(s.arrived_at)}` : ""}
      </p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full bg-green-2"
          style={{ width: `${(s.current_stage / total) * 100}%` }}
        />
      </div>
      {s.service !== "clear_only" &&
        s.service !== "clear_deliver" &&
        s.status !== "completed" && (
          <div className="mt-4 -mx-2 sm:mx-0">
            <RouteMap
              dark
              title={PHASE_LABEL[phaseOf(s).phase]}
              note="Position follows the stages our team records"
              dots={[
                {
                  id: s.id,
                  label: s.ref,
                  pos: routePosition(s),
                  tone: s.status === "issue" ? "warn" : undefined,
                },
              ]}
            />
          </div>
        )}
      {s.pod?.verified_at && (
        <p className="mt-3 rounded-xl bg-green-2/20 px-3 py-2 text-sm">
          <b>Delivered</b> to {s.pod.receiver} on {date(s.pod.verified_at)},
          confirmed with the one-time code sent to your phone.{" "}
          {s.pod.signature_path && (
            <a
              href={fileHref(s.pod.signature_path)!}
              target="_blank"
              className="font-bold underline"
            >
              Signature
            </a>
          )}
          {s.pod.photo_path && (
            <>
              {" · "}
              <a
                href={fileHref(s.pod.photo_path)!}
                target="_blank"
                className="font-bold underline"
              >
                Handover photo
              </a>
            </>
          )}
        </p>
      )}
      {finish && (
        <p className="mt-2 text-xs text-white/60">
          Target finish {date(s.revised_eta ?? finish)}. A target, not a
          guarantee: Customs and the port set their own pace.
        </p>
      )}
      {s.delay_reason && (
        <p className="mt-3 rounded-xl bg-amber px-3 py-2 text-sm font-semibold text-navy">
          Delay: {s.delay_reason} Responsible: {s.delay_party}. Revised date{" "}
          {date(s.revised_eta)}.
        </p>
      )}
      {clock && (
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <p
            className={`rounded-xl px-3 py-2 ${clock.storageDaysLeft! <= 0 ? "bg-danger" : clock.storageDaysLeft! <= 1 ? "bg-amber text-navy" : "bg-white/10"}`}
          >
            <b>Terminal storage</b>
            <br />
            {clock.storageDaysLeft! > 0
              ? `Free until ${short(clock.storageFrom)} (${clock.storageDaysLeft} day${clock.storageDaysLeft === 1 ? "" : "s"} left)`
              : `Running since ${short(clock.storageFrom)}`}
          </p>
          <p
            className={`rounded-xl px-3 py-2 ${clock.demurrageDaysLeft! <= 0 ? "bg-danger" : clock.demurrageDaysLeft! <= 2 ? "bg-amber text-navy" : "bg-white/10"}`}
          >
            <b>Shipping-line demurrage</b>
            <br />
            {clock.demurrageDaysLeft! > 0
              ? `Free until ${short(clock.demurrageFrom)}`
              : `Running since ${short(clock.demurrageFrom)}`}
          </p>
          <p className="rounded-xl bg-white/10 px-3 py-2">
            <b>In port</b>
            <br />
            Day {clock.day}
            {clock.detentionFrom
              ? ` · container detention from ${short(clock.detentionFrom)}`
              : ""}
          </p>
        </div>
      )}
    </div>
  );
}

/** The client's next step: what happens, who acts, amount due, estimated date, how to reach us. */
export async function WhatsNext({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  const n = whatsNext(s, b);
  if (!n) return null;
  const sc = await supportContact();
  const contact = [
    sc.whatsapp && `WhatsApp +${sc.whatsapp}`,
    sc.phone && `call ${sc.phone}`,
    sc.email && `email ${sc.email}`,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <section
      className={`card p-5 ${n.urgent ? "border-amber ring-2 ring-amber/30" : "border-green ring-2 ring-green/15"}`}
    >
      <p className="label-muted">What happens next</p>
      <p className="mt-1 text-lg font-extrabold">{n.title}</p>
      {n.detail && <p className="mt-1 text-sm text-ink-2">{n.detail}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-ink-2">Who acts</dt>
          <dd className="font-bold">{n.party}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">Amount due</dt>
          <dd className="font-bold">
            {n.amount ? ngn(n.amount) : "Nothing now"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">
            {n.party === "You" ? "By" : "Estimated"}
          </dt>
          <dd className="font-bold">{n.eta ? date(n.eta) : "–"}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">Questions?</dt>
          <dd className="font-bold">
            <a href="#messages" className="text-sea underline">
              Message us
            </a>
          </dd>
        </div>
      </dl>
      {contact && <p className="mt-2 text-xs text-ink-2">Or {contact}.</p>}
    </section>
  );
}

/** "My payment schedule": the four stages, what each covers, amount and status. */
export function PaymentSchedule({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  if (!b.quote) return null;
  const lines = baselineLinesPure(s, b.quote.lines);
  const names = payStagesFor(s.service);
  const sched = paymentSchedule(lines, s.service);
  const totalPlanned = sched.reduce((a, x) => a + x.amount, 0);
  return (
    <section className="card p-5">
      <h2 className="text-lg font-extrabold">My payment schedule</h2>
      <p className="mb-3 text-sm text-ink-2">
        You never pay the whole amount up front. Each payment is billed when its
        stage is reached, with an official receipt.
      </p>
      <ol className="flex flex-col">
        {sched.map((x) => {
          const bill = b.payments.find(
            (p) =>
              p.kind === "stage" &&
              p.pay_stage === x.pay &&
              p.status !== "void",
          );
          const status =
            bill?.status === "paid"
              ? "Paid"
              : bill?.status === "due"
                ? "Due now"
                : "Not yet billed";
          return (
            <li
              key={x.pay}
              className="flex gap-3 border-b border-line py-3 last:border-0"
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${bill?.status === "paid" ? "bg-green text-white" : bill?.status === "due" ? "bg-amber text-navy" : "bg-mist text-ink-2"}`}
              >
                {x.pay}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-bold">{names[x.pay].short}</p>
                  <p className="text-right font-extrabold">
                    {ngn(bill?.amount_ngn ?? x.amount)}
                    {foreignTotals(
                      lines.filter((l) => l.pay === x.pay),
                      s.firm_status === "accepted"
                        ? undefined
                        : b.quote?.fx_rate,
                    ).map((f) => (
                      <span
                        key={f.cur}
                        className="block text-xs font-semibold text-ink-2"
                      >
                        includes {money(f.amt, f.cur)} at{" "}
                        {rateText(f.rate, f.cur)}
                      </span>
                    ))}
                  </p>
                </div>
                <p className="text-xs text-ink-2">{names[x.pay].covers}</p>
                <p className="mt-0.5 text-xs font-bold text-ink-2">
                  {status}
                  {bill?.status !== "paid" && !bill && x.pay === 2
                    ? " · estimate: the PAAR sets the exact duty"
                    : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex items-baseline justify-between border-t-2 border-navy pt-2">
        <p className="font-extrabold">Total estimated payments</p>
        <p className="text-lg font-extrabold">{ngn(totalPlanned)}</p>
      </div>
    </section>
  );
}

export function PaymentsPanel({
  b,
  canPay,
  staff,
}: {
  b: ShipmentBundle;
  canPay: boolean;
  staff?: boolean;
}) {
  const list = b.payments.filter(
    (p) => staff || (p.status !== "pending_approval" && p.status !== "void"),
  );
  if (!list.length) return null;
  const STATUS: Record<string, string> = {
    pending_approval: "Waiting for staff approval",
    awaiting_client: "Needs your approval",
    due: "Due",
    paid: "Paid",
    void: "Cancelled",
  };
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-extrabold">Bills and receipts</h2>
      <ul className="flex flex-col gap-2">
        {list.map((p) => (
          <li
            key={p.id}
            className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${p.status === "due" || p.status === "awaiting_client" ? "border-amber bg-amber/10" : p.status === "void" ? "border-line opacity-60" : "border-line"}`}
          >
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
                {p.kind === "stage"
                  ? `Payment ${p.pay_stage}`
                  : p.kind === "debit_note"
                    ? "Customs debit note"
                    : "Extra charge"}{" "}
                · {STATUS[p.status]}
              </p>
              <p className="text-sm font-semibold">{p.label}</p>
              {p.reason && (
                <p className="text-xs text-ink-2">Why: {p.reason}</p>
              )}
              <p className="text-xs text-ink-2">
                {p.status === "paid"
                  ? `Paid ${date(p.paid_at)}${p.method === "transfer" ? " by bank transfer" : ""}`
                  : p.status === "due"
                    ? `Due by ${date(p.due_at)}`
                    : ""}
                {p.evidence_path && (
                  <>
                    {" · "}
                    <a
                      href={fileHref(p.evidence_path)!}
                      target="_blank"
                      className="font-bold text-sea underline"
                    >
                      Official document
                    </a>
                  </>
                )}
              </p>
            </div>
            <p className="mr-auto text-lg font-extrabold sm:mr-0">
              {ngn(p.amount_ngn)}
            </p>
            {p.status === "due" && canPay && (
              <form action={payAction}>
                <input type="hidden" name="payment_id" value={p.id} />
                <button className="btn-amber !py-2">Pay now</button>
              </form>
            )}
            {p.status === "awaiting_client" && canPay && (
              <form action={clientExtraDecisionAction} className="flex gap-2">
                <input type="hidden" name="payment_id" value={p.id} />
                <button
                  name="decision"
                  value="accept"
                  className="btn-primary !py-2"
                >
                  Approve
                </button>
                <button
                  name="decision"
                  value="query"
                  className="btn-ghost !py-2"
                >
                  Query it
                </button>
              </form>
            )}
            {p.status === "paid" && (
              <Link
                href={`/shipments/${p.shipment_id}/receipt/${p.id}`}
                className="text-xs font-bold text-sea underline"
              >
                Receipt
              </Link>
            )}
          </li>
        ))}
      </ul>
      {b.refunds.filter((r) => staff || r.status !== "rejected").length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {b.refunds.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap justify-between gap-2 rounded-lg bg-mist px-3 py-2"
            >
              <span>
                Refund · {r.reason}{" "}
                <span className="text-xs text-ink-2">
                  (
                  {r.status === "paid"
                    ? `paid ${date(r.paid_at)}, ref ${r.reference}`
                    : r.status.replace("_", " ")}
                  )
                </span>
              </span>
              <b>{ngn(r.amount_ngn)}</b>
            </li>
          ))}
        </ul>
      )}
      {canPay && (
        <p className="mt-3 text-xs text-ink-2">
          Card, bank transfer or USSD through Paystack. Storage caused by late
          payment is charged at cost.
        </p>
      )}
    </section>
  );
}

function latest(evs: StageEvent[], ev: StageEvent) {
  const corrections = evs.filter(
    (e) => e.kind === "correction" && e.corrects_event_id === ev.id,
  );
  return corrections.length ? corrections[corrections.length - 1] : ev;
}

export function StageTimeline({
  s,
  b,
  staff,
  correctForm,
}: {
  s: Shipment;
  b: ShipmentBundle;
  staff?: boolean;
  correctForm?: (e: StageEvent) => React.ReactNode;
}) {
  const stages = stagesFor(s.service, s.cargo);
  return (
    <section className="card p-5">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold">Every stage, with proof</h2>
        <span className="rounded-full bg-mist px-2.5 py-0.5 text-xs font-extrabold text-navy">
          {Math.min(s.current_stage, stages.length)} of {stages.length} done ·{" "}
          {phaseOf(s).pct}%
        </span>
      </div>
      <p className="mb-4 text-xs text-ink-2">
        Updated by our team as each step happens
        {staff ? "" : ", with the document behind it"}.
      </p>
      <ol className="relative flex flex-col">
        {stages.map((st, i) => {
          const original = b.events.find(
            (e) => e.stage === st.no && e.kind === "completed",
          );
          const done = original ? latest(b.events, original) : null;
          const others = b.events.filter(
            (e) =>
              e.stage === st.no &&
              (e.kind === "update" ||
                e.kind === "issue" ||
                e.kind === "delay" ||
                (staff && e.kind === "override")),
          );
          const history =
            staff && original
              ? b.events.filter(
                  (e) =>
                    e.kind === "correction" &&
                    e.corrects_event_id === original.id,
                )
              : [];
          const current =
            !done && s.status !== "completed" && st.no === s.current_stage + 1;
          const last = i === stages.length - 1;
          const ph = phaseOf({
            ...s,
            current_stage: st.no,
            status: "active",
          }).phase;
          const prevPh = i
            ? phaseOf({
                ...s,
                current_stage: stages[i - 1].no,
                status: "active",
              }).phase
            : null;
          return (
            <Fragment key={st.no}>
              {ph !== prevPh && (
                <li className="mb-2 flex items-center gap-2 pl-9 text-[11px] font-extrabold tracking-wider text-sea uppercase">
                  {PHASE_LABEL[ph]}
                  <span className="h-px flex-1 bg-line" />
                </li>
              )}
              <li className="relative flex gap-3 pb-5">
                {!last && (
                  <span
                    className={`absolute top-7 left-[13px] h-[calc(100%-24px)] w-0.5 ${done ? "bg-green" : "bg-line"}`}
                  />
                )}
                <span
                  className={`z-10 grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${done ? "bg-green text-white" : current ? "bg-amber text-navy ring-4 ring-amber/25" : "border-2 border-line bg-white text-ink-2"}`}
                >
                  {done ? <Check /> : st.no}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p
                      className={`font-bold ${!done && !current ? "text-ink-2" : ""}`}
                    >
                      {st.title}
                    </p>
                    {st.pay && (
                      <span className="rounded bg-mist px-1.5 py-0.5 text-[11px] font-extrabold text-ink-2">
                        PAY {st.pay}
                      </span>
                    )}
                    {current && (
                      <span className="text-[11px] font-bold text-ink-2">
                        {st.party}
                      </span>
                    )}
                  </div>
                  {done ? (
                    <div className="mt-1 text-sm">
                      <p className="text-ink-2">{done.note}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-ink-2">
                          {dateTime(original!.created_at)}
                          {staff && original!.actor_name
                            ? ` · ${original!.actor_name}`
                            : ""}
                          {done !== original ? " · corrected" : ""}
                        </span>
                        {done.proof_path && (
                          <a
                            className="font-bold text-sea underline"
                            href={fileHref(done.proof_path)!}
                            target="_blank"
                          >
                            {done.proof_name ?? "Proof"}
                          </a>
                        )}
                      </p>
                      {history.length > 0 && (
                        <details className="mt-1 text-xs text-ink-2">
                          <summary className="cursor-pointer">
                            History ({history.length} correction
                            {history.length > 1 ? "s" : ""})
                          </summary>
                          <ul className="mt-1 list-disc pl-4">
                            <li>
                              Original by {original!.actor_name || "staff"},{" "}
                              {dateTime(original!.created_at)}:{" "}
                              <s>{original!.note}</s>
                            </li>
                            {history.map((h) => (
                              <li key={h.id}>
                                {h.actor_name}, {dateTime(h.created_at)}:
                                &ldquo;{h.note}&rdquo; (reason: {h.reason})
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {staff && original && correctForm?.(original)}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-2">
                      {st.hint ? `${st.hint} ` : ""}Proof: {st.proof}
                    </p>
                  )}
                  {others.map((u) => (
                    <div
                      key={u.id}
                      className={`mt-2 rounded-lg px-3 py-2 text-sm ${u.kind === "issue" || u.kind === "delay" ? "bg-amber/15" : u.kind === "override" ? "bg-danger/10" : "bg-mist"}`}
                    >
                      <p>
                        <b>
                          {u.kind === "issue"
                            ? "Issue raised: "
                            : u.kind === "delay"
                              ? "Delay: "
                              : u.kind === "override"
                                ? "Gate overridden: "
                                : "Update: "}
                        </b>
                        {u.note}
                        {u.kind === "override" && u.reason
                          ? ` Reason: ${u.reason}`
                          : ""}
                        {u.kind === "delay" && u.reason ? ` (${u.reason})` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-2">
                        {dateTime(u.created_at)}
                        {staff && u.actor_name ? ` · ${u.actor_name}` : ""}
                        {u.proof_path && (
                          <>
                            {" · "}
                            <a
                              className="font-bold text-sea underline"
                              href={fileHref(u.proof_path)!}
                              target="_blank"
                            >
                              {u.proof_name}
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}

/** Quote vs actual per line: quoted, actual, pending, variance and evidence. Cards on phones, a table on wider screens. */
export function QuoteVsActual({
  s,
  b,
  staff,
}: {
  s: Shipment;
  b: ShipmentBundle;
  staff?: boolean;
}) {
  if (!b.quote || s.current_stage < 3) return null;
  const L = shipmentLedger(s, b.quote, b.payments, b.actuals, b.refunds);
  const firm = s.firm_status === "accepted" && s.firm_lines;
  const varCls = (v: number | null) =>
    v === null
      ? "text-ink-2"
      : v > 0
        ? "text-danger"
        : v < 0
          ? "text-green"
          : "";
  const sign = (v: number | null) =>
    v === null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${ngn(Math.abs(v))}`;
  const base = baselineLinesPure(s, b.quote.lines);
  const abroad = (key: string) => {
    const l = base.find((x) => x.key === key);
    const f =
      l &&
      foreignOf(l, s.firm_status === "accepted" ? undefined : b.quote?.fx_rate);
    return f ? (
      <span className="block text-[11px] font-semibold text-ink-2">
        {money(f.amt, f.cur)}
      </span>
    ) : null;
  };
  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold">Quote vs actual</h2>
        <Link
          href={`/shipments/${s.id}/statement`}
          className="text-sm font-bold text-sea underline"
        >
          {L.settled ? "Final statement" : "Statement so far"}
        </Link>
      </div>
      <ul className="flex flex-col gap-2 sm:hidden">
        {L.rows.map((r) => (
          <li key={r.key} className="rounded-xl border border-line p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold">{r.label}</p>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${r.payee === "company" ? "bg-navy text-white" : "bg-mist text-ink-2"}`}
              >
                {r.payee === "company" ? "OUR FEE" : "PASS-THROUGH"}
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-ink-2">{firm ? "Firm quote" : "Quoted"}</dt>
                <dd className="text-sm font-bold">
                  {ngn(r.quoted)}
                  {abroad(r.key)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-2">Actual</dt>
                <dd className="text-sm font-bold">
                  {r.actual !== null
                    ? ngn(r.actual)
                    : r.pending !== null && staff
                      ? `${ngn(r.pending)}*`
                      : "Pending"}
                </dd>
              </div>
              <div>
                <dt className="text-ink-2">Difference</dt>
                <dd className={`text-sm font-bold ${varCls(r.variance)}`}>
                  {sign(r.variance)}
                </dd>
              </div>
            </dl>
            {r.evidence && (
              <a
                className="mt-2 inline-block text-xs font-bold text-sea underline"
                href={fileHref(r.evidence)!}
                target="_blank"
              >
                Receipt
              </a>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-2">
              <th className="py-1.5 font-bold">Line</th>
              <th className="py-1.5 text-right font-bold">
                {firm ? "Firm quote" : "Quoted"}
              </th>
              <th className="py-1.5 text-right font-bold">Actual</th>
              <th className="py-1.5 text-right font-bold">Difference</th>
              <th className="py-1.5 text-right font-bold">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {L.rows.map((r) => (
              <tr key={r.key}>
                <td className="py-2 pr-2">
                  {r.label}
                  {r.payee === "company" && (
                    <span className="ml-1.5 rounded bg-navy px-1 text-[10px] font-extrabold text-white">
                      OUR FEE
                    </span>
                  )}
                </td>
                <td className="py-2 text-right">
                  {ngn(r.quoted)}
                  {abroad(r.key)}
                </td>
                <td className="py-2 text-right font-bold">
                  {r.actual !== null ? (
                    ngn(r.actual)
                  ) : r.pending !== null && staff ? (
                    <span className="text-amber-700">
                      {ngn(r.pending)} (awaiting approval)
                    </span>
                  ) : (
                    <span className="text-ink-2">Pending</span>
                  )}
                </td>
                <td
                  className={`py-2 text-right font-bold ${varCls(r.variance)}`}
                >
                  {sign(r.variance)}
                </td>
                <td className="py-2 text-right">
                  {r.evidence ? (
                    <a
                      className="font-bold text-sea underline"
                      href={fileHref(r.evidence)!}
                      target="_blank"
                    >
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
      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-mist p-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-ink-2">You have paid</dt>
          <dd className="font-extrabold">{ngn(L.received - L.refunded)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">Third-party costs so far</dt>
          <dd className="font-extrabold">{ngn(L.passActual)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">Our fee</dt>
          <dd className="font-extrabold">{ngn(L.fee)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">
            {L.settled
              ? L.clientBalance! >= 0
                ? "Owed back to you"
                : "Still to pay"
              : "Balance"}
          </dt>
          <dd className="font-extrabold">
            {L.settled ? ngn(Math.abs(L.clientBalance!)) : "After final costs"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

type DocState = "missing" | "uploaded" | "checked" | "rejected";
const DOC_BADGE: Record<DocState, [string, string]> = {
  missing: ["Missing", "bg-mist text-ink-2"],
  uploaded: ["Uploaded · being checked", "bg-sea/10 text-sea"],
  checked: ["Checked ✓", "bg-green/10 text-green"],
  rejected: ["Not accepted", "bg-danger/10 text-danger"],
};

export function Documents({
  s,
  b,
  canUpload,
  me,
}: {
  s: Shipment;
  b: ShipmentBundle;
  canUpload: boolean;
  me: Profile;
}) {
  const staff = isStaff(me.role);
  const mayOpenSensitive = !staff || can(me.role, "docs.sensitive");
  const mayReview = staff && can(me.role, "docs.sensitive");
  const list = docChecklist(s.service, s.cargo);
  const rows = list.map((d) => {
    const files = b.documents.filter((x) => x.kind === d.kind && !x.purged_at);
    const latest = files[files.length - 1];
    const state: DocState = !latest
      ? "missing"
      : latest.review_status === "rejected"
        ? "rejected"
        : latest.review_status === "checked"
          ? "checked"
          : "uploaded";
    return { d, files, latest, state };
  });
  const required = rows.filter((r) => r.d.required);
  const done = required.filter(
    (r) => r.state === "uploaded" || r.state === "checked",
  ).length;
  const checked = required.filter((r) => r.state === "checked").length;
  const others = b.documents.filter(
    (x) => !list.some((d) => d.kind === x.kind),
  );
  return (
    <section id="documents" className="card scroll-mt-20 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold">Documents</h2>
        <p className="text-sm font-bold text-navy">
          {done} of {required.length} required uploaded
          {checked ? ` · ${checked} checked` : ""}
        </p>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-mist"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={required.length}
        aria-valuenow={done}
        aria-label="Required documents uploaded"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-sea to-green transition-all"
          style={{
            width: `${required.length ? (done / required.length) * 100 : 100}%`,
          }}
        />
      </div>
      <p className="mt-2 mb-3 text-sm text-ink-2">
        We need each document below. Upload each one with its own button; you
        can add more than one file (for example the front and back of an ID).
        Our licensed agent checks them at stage 2. Files are stored encrypted,
        and ID and tax documents can only be opened by you and the staff who
        need them.
      </p>
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {rows.map(({ d, files, latest, state }) => (
          <li
            key={d.kind}
            className={`flex gap-3 p-3 ${state === "rejected" ? "bg-danger/5" : ""}`}
          >
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${state === "checked" ? "bg-green text-white" : state === "uploaded" ? "bg-sea text-white" : state === "rejected" ? "bg-danger text-white" : "border-2 border-line"}`}
            >
              {state === "checked" || state === "uploaded" ? (
                <Check />
              ) : state === "rejected" ? (
                <span className="text-xs font-extrabold">!</span>
              ) : null}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="font-bold">{d.label}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${d.required ? DOC_BADGE[state][1] : state === "missing" ? "bg-mist text-ink-2" : DOC_BADGE[state][1]}`}
                >
                  {!d.required && state === "missing"
                    ? "If it applies"
                    : DOC_BADGE[state][0]}
                </span>
              </div>
              {state === "rejected" && latest?.review_reason && (
                <p className="mt-1 text-sm text-danger">
                  Reason: {latest.review_reason} Please upload a new copy.
                </p>
              )}
              {files.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-1 text-xs">
                  {files.map((h) => (
                    <li key={h.id}>
                      <span className="flex flex-wrap items-center gap-x-2">
                        {d.sensitive && !mayOpenSensitive ? (
                          <span className="text-ink-2">
                            {h.name} (restricted)
                          </span>
                        ) : (
                          <a
                            href={fileHref(h.path, 10)!}
                            target="_blank"
                            className="font-bold break-all text-sea underline"
                          >
                            {h.name}
                          </a>
                        )}
                        <span className="text-ink-2">{date(h.created_at)}</span>
                        {h.review_status !== "pending" && (
                          <span
                            className={
                              h.review_status === "checked"
                                ? "font-bold text-green"
                                : "font-bold text-danger"
                            }
                          >
                            {h.review_status === "checked"
                              ? "checked"
                              : "not accepted"}
                          </span>
                        )}
                      </span>
                      {mayReview && h.review_status === "pending" && (
                        <DocReview docId={h.id} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {canUpload && (
              <DocRowUpload
                shipmentId={s.id}
                kind={d.kind}
                label={d.label}
                cta={
                  state === "missing"
                    ? "Upload"
                    : state === "rejected"
                      ? "Upload new copy"
                      : "Add file"
                }
              />
            )}
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <div className="mt-3 text-xs">
          <p className="font-bold text-ink-2">Other files</p>
          {others.map((h) => (
            <a
              key={h.id}
              href={fileHref(h.path, 10)!}
              target="_blank"
              className="mr-3 font-bold break-all text-sea underline"
            >
              {h.name}
            </a>
          ))}
        </div>
      )}
      {canUpload && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-bold text-sea">
            Send another document
          </summary>
          <div className="mt-2">
            <DocUpload shipmentId={s.id} kinds={[]} />
          </div>
        </details>
      )}
      {!staff && (
        <p className="mt-3 text-xs text-ink-2">
          We never ask for your BVN: it goes to your bank directly for the Form
          M.
        </p>
      )}
    </section>
  );
}

export function Messages({
  s,
  b,
  me,
}: {
  s: Shipment;
  b: ShipmentBundle;
  me: Profile;
}) {
  const staff = isStaff(me.role);
  return (
    <section id="messages" className="card scroll-mt-20 p-5">
      <h2 className="mb-3 text-lg font-extrabold">Messages</h2>
      <ul className="mb-3 flex max-h-96 flex-col gap-2 overflow-y-auto">
        {b.messages.length === 0 && (
          <li className="text-sm text-ink-2">
            No messages yet. Ask us anything about your file.
          </li>
        )}
        {b.messages.map((m) => {
          const mine = m.author_id === me.id;
          return (
            <li
              key={m.id}
              className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${m.internal ? "self-stretch border border-dashed border-amber bg-amber/10" : mine ? "self-end bg-navy text-white" : "self-start bg-mist"}`}
            >
              <p
                className={`text-[11px] font-bold ${mine && !m.internal ? "text-white/60" : "text-ink-2"}`}
              >
                {m.internal ? "INTERNAL NOTE · " : ""}
                {isStaff(m.author_role)
                  ? staff
                    ? `${m.author_name} (${ROLE_LABEL[m.author_role]})`
                    : "Clear Now Now team"
                  : m.author_name}{" "}
                · {dateTime(m.created_at)}
                {m.stage ? ` · stage ${m.stage}` : ""}
              </p>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </li>
          );
        })}
      </ul>
      <MessageForm
        shipmentId={s.id}
        stage={s.current_stage}
        staff={staff && can(me.role, "notes.internal")}
      />
    </section>
  );
}

export function Summary({ s, b }: { s: Shipment; b: ShipmentBundle }) {
  return (
    <section className="card p-5 text-sm">
      <h2 className="mb-2 text-lg font-extrabold">File details</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt className="text-ink-2">Service</dt>
        <dd className="font-semibold">
          {SERVICE_LABEL[s.service]}{" "}
          <Link
            href={`/services#${s.service}`}
            className="text-xs font-bold text-sea underline"
          >
            what&apos;s included
          </Link>
        </dd>
        <dt className="text-ink-2">Method</dt>
        <dd className="font-semibold">
          {s.method === "roro" ? "RoRo" : "Container"}
        </dd>
        <dt className="text-ink-2">Importer</dt>
        <dd className="font-semibold">{s.consignee_name}</dd>
        {s.bl_number && (
          <>
            <dt className="text-ink-2">Bill of lading</dt>
            <dd className="font-semibold">{s.bl_number}</dd>
          </>
        )}
        <dt className="text-ink-2">Deliver to</dt>
        <dd className="font-semibold">{s.delivery_address}</dd>
        {b.quote && (
          <>
            <dt className="text-ink-2">Quote</dt>
            <dd className="font-semibold">
              <a className="text-sea underline" href={`/quote/${b.quote.ref}`}>
                {b.quote.ref}
              </a>{" "}
              · {ngn(b.quote.total_ngn)}
              {b.quote.indicative ? " (indicative)" : ""}
            </dd>
          </>
        )}
        <dt className="text-ink-2">Agreement</dt>
        <dd className="font-semibold">
          {s.agreed_at ? (
            <Link
              href={`/shipments/${s.id}/agreement`}
              className="text-sea underline"
            >
              Version {s.agreement_version}, accepted {dateTime(s.agreed_at)}
            </Link>
          ) : (
            "–"
          )}
        </dd>
      </dl>
    </section>
  );
}

/** Stage 3: the re-priced firm quote, shown to the client with accept / decline when it moved more than the threshold. */
export function FirmQuotePanel({
  s,
  b,
  canDecide,
}: {
  s: Shipment;
  b: ShipmentBundle;
  canDecide: boolean;
}) {
  if (!b.quote || !s.firm_lines || s.firm_status === "none") return null;
  if (s.firm_status === "accepted" && s.current_stage >= 3) return null;
  const total = s.firm_total_ngn ?? 0;
  const pct = b.quote.total_ngn
    ? ((total - b.quote.total_ngn) / b.quote.total_ngn) * 100
    : 0;
  const tone =
    s.firm_status === "awaiting_client"
      ? "border-amber ring-2 ring-amber/30"
      : s.firm_status === "declined"
        ? "border-danger"
        : "border-green";
  return (
    <section className={`card p-5 ${tone}`}>
      <h2 className="text-lg font-extrabold">Your firm quote</h2>
      <p className="mb-3 text-sm text-ink-2">
        We re-priced your file after checking your documents.{" "}
        {s.firm_status === "awaiting_client" &&
          "The total moved more than the agreed threshold from your instant quote, so we need your OK before Payment 1."}
        {s.firm_status === "accepted" && "Confirmed."}
        {s.firm_status === "declined" &&
          "You declined this figure. Our team will contact you."}
      </p>
      {s.firm_note && (
        <p className="mb-3 rounded-lg bg-mist px-3 py-2 text-sm">
          {s.firm_note}
        </p>
      )}
      <ul className="divide-y divide-line text-sm">
        {s.firm_lines.map((l) => {
          const was = b.quote!.lines.find((x) => x.key === l.key)?.ngn ?? 0;
          return (
            <li
              key={l.key}
              className="flex flex-wrap justify-between gap-x-3 py-2"
            >
              <span className="min-w-0">{l.label}</span>
              <span>
                <span className="text-xs text-ink-2">{ngn(was)} → </span>
                <b
                  className={
                    l.ngn > was
                      ? "text-danger"
                      : l.ngn < was
                        ? "text-green"
                        : ""
                  }
                >
                  {ngn(l.ngn)}
                </b>
              </span>
            </li>
          );
        })}
        <li className="flex justify-between py-2 font-extrabold">
          <span>Total</span>
          <span>
            {ngn(total)}{" "}
            <span className="text-xs">
              ({pct >= 0 ? "+" : ""}
              {pct.toFixed(1)}%)
            </span>
          </span>
        </li>
      </ul>
      {canDecide && s.firm_status === "awaiting_client" && (
        <form
          action={firmQuoteDecisionAction}
          className="mt-4 flex flex-wrap gap-2"
        >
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
