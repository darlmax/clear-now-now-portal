import Link from "next/link";
import { notFound } from "next/navigation";
import { addUpdateAction, assignAction, completeStageAction, correctStageAction, portTimesAction, resolveIssueAction, reviewAction } from "@/app/actions/admin";
import { markRefundPaidAction, recordActualAction, requestExtraBillAction, requestRefundAction, requestSupplierPaymentAction, submitTransferAction } from "@/app/actions/finance";
import { containerDetailsAction } from "@/app/actions/cargo";
import { confirmDeliveryAction, sendDeliveryCodeAction } from "@/app/actions/delivery";
import { ActionForm, FirmQuoteForm, OverrideToggle } from "@/components/AdminControls";
import { SignaturePad } from "@/components/SignaturePad";
import { LiveRefresh } from "@/components/ShipmentClient";
import { Documents, FirmQuotePanel, Messages, PaymentSchedule, PaymentsPanel, QuoteVsActual, ShipmentHeader, StageTimeline, Summary, WhatsNext } from "@/components/ShipmentView";
import { APPROVAL_LABEL } from "@/lib/approvals";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { shipmentLedger } from "@/lib/finance";
import { date, dateTime, ngn } from "@/lib/format";
import { baselineLines, getRateBook, loadShipmentBundle } from "@/lib/portal";
import { billFromQuote, computeQuote } from "@/lib/quote";
import { can, ROLE_LABEL } from "@/lib/roles";
import { getConfig, setting } from "@/lib/settings";
import { payStagesFor, stagesFor } from "@/lib/stages";
import { fileHref } from "@/lib/storage";
import { nextStage, unmetGates } from "@/lib/workflow";

export const metadata = { title: "Staff · File" };

function Card({ title, children, tone = "" }: { title: string; children: React.ReactNode; tone?: string }) {
  return (
    <section className={`card p-5 ${tone}`}>
      <h2 className="mb-3 text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default async function AdminShipment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requirePerm("shipments.view", `/admin/shipments/${id}`);
  const s = await db.get("shipments", { id });
  if (!s) notFound();
  const [b, pt, gates, threshold] = await Promise.all([loadShipmentBundle(s), getConfig("port_times"), getConfig("stage_gates"), setting("reprice_threshold_pct", 5)]);
  const next = nextStage(s);
  const unmet = next ? unmetGates(s, b, gates, next) : [];
  const names = payStagesFor(s.service);
  const lines = b.quote ? baselineLines(s, b.quote.lines) : [];
  const billDefault = next?.pay && b.quote && !b.payments.some((p) => p.kind === "stage" && p.pay_stage === next.pay && p.status !== "void") ? { amount: billFromQuote(lines, next.pay, s.service), label: names[next.pay].covers } : null;
  const firmNo = stagesFor(s.service, s.cargo).find((x) => x.key === "firm_quote")!.no;
  const showFirm = b.quote && s.current_stage < firmNo && can(me.role, "firmquote.send");
  const firmBlocked: string[] = [];
  if (showFirm && b.quote) {
    const now = computeQuote(b.quote.input, await getRateBook());
    if (now.ok && now.indicative) firmBlocked.push(...now.warnings);
    if (s.review_status === "pending" || s.review_status === "rejected") firmBlocked.push("The licensed agent's manual review is not cleared.");
  }
  const due = b.payments.filter((p) => p.status === "due");
  const L = b.quote ? shipmentLedger(s, b.quote, b.payments, b.actuals, b.refunds) : null;
  const pendingApprovals = b.approvals.filter((a) => a.status === "pending");
  const staffName = (uid: string | null) => b.staff.find((p) => p.id === uid)?.full_name ?? "Unassigned";
  const lineChoices = [...lines.filter((l) => l.key !== "our_fee").map((l) => ({ key: l.key, label: l.label })), ...b.payments.filter((p) => p.kind !== "stage" && p.status !== "void" && p.status !== "pending_approval").map((p) => ({ key: `extra:${p.id}`, label: `Extra: ${p.label}` }))];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <LiveRefresh />
      <Link href="/admin/files" className="text-sm font-bold text-sea">
        ← All files
      </Link>
      <div className="mt-3">
        <ShipmentHeader s={s} b={b} pt={pt} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-mist px-3 py-1 font-bold">Owner of file: {staffName(s.assigned_to)}</span>
        <span className="rounded-full bg-mist px-3 py-1 font-bold">Escalation: {staffName(s.escalation_owner)}</span>
        {pendingApprovals.length > 0 && (
          <Link href="/admin/approvals" className="rounded-full bg-amber px-3 py-1 font-extrabold">
            {pendingApprovals.length} waiting for approval
          </Link>
        )}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          {(s.review_status === "pending" || s.review_status === "rejected") && (
            <Card title="Manual review by the licensed agent" tone="border-amber ring-2 ring-amber/30">
              <ul className="mb-3 list-disc pl-5 text-sm">
                {(s.review_reasons ?? []).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {s.review_note && <p className="mb-3 rounded-lg bg-mist px-3 py-2 text-sm">Last note: {s.review_note}</p>}
              {can(me.role, "review.clear") ? (
                <ActionForm action={reviewAction} submit="Save review">
                  <input type="hidden" name="shipment_id" value={s.id} />
                  <div className="flex gap-4 text-sm font-semibold">
                    <label className="flex items-center gap-1.5">
                      <input type="radio" name="decision" value="cleared" defaultChecked className="accent-green" /> Cleared
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="radio" name="decision" value="rejected" className="accent-danger" /> Can&apos;t proceed
                    </label>
                  </div>
                  <textarea name="note" className="input" rows={2} placeholder="What you checked (manufacture date, title, classification, value)" required />
                </ActionForm>
              ) : (
                <p className="text-sm text-ink-2">Only the licensed agent or owner can clear this.</p>
              )}
            </Card>
          )}

          {showFirm && b.quote && (
            <Card title="Stage 3 · Firm quote">
              <p className="mb-3 text-sm text-ink-2">
                After the documents and car are checked, enter the real figures for each line.{" "}
                {s.firm_status === "awaiting_client" && <b>Sent, waiting for the client to accept. </b>}
                {s.firm_status === "accepted" && <b>Confirmed. You can complete stage 3. </b>}
                {s.firm_status === "declined" && <b>The client declined. Call them, then send a revised figure. </b>}
              </p>
              <FirmQuoteForm shipmentId={s.id} lines={b.quote.lines} total={b.quote.total_ngn} threshold={threshold} current={s.firm_lines ? Object.fromEntries(s.firm_lines.map((l) => [l.key, l.ngn])) : null} blocked={firmBlocked} />
            </Card>
          )}

          {s.cargo && (
            <Card title="Container">
              <p className="text-sm">
                {s.cargo.container === "shared" ? "Shared container (part load)" : `${s.cargo.container} container`} · {s.cargo.commodity}
                {s.cargo.hs_code ? ` · HS ${s.cargo.hs_code}` : ""} · enquiry {s.cargo.enquiry_ref}
              </p>
              {can(me.role, "updates.post") && (
                <ActionForm action={containerDetailsAction} submit="Save container details" btn="btn-ghost !py-2" className="mt-2">
                  <input type="hidden" name="id" value={s.id} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input name="container_no" defaultValue={s.cargo.container_no} className="input" placeholder="Container number, e.g. MSCU1234567" />
                    <input name="seal_no" defaultValue={s.cargo.seal_no} className="input" placeholder="Seal number" />
                  </div>
                </ActionForm>
              )}
              {s.container_returned_at && <p className="mt-2 text-sm font-bold text-green">Empty container returned {date(s.container_returned_at)}</p>}
            </Card>
          )}

          {can(me.role, "stages.complete") && next && (next.key === "delivered" || next.key === "released_port" || next.key === "gate_out") && (
            <Card title="Proof of delivery" tone={s.pod?.verified_at ? "" : "border-amber ring-2 ring-amber/30"}>
              {s.pod?.verified_at ? (
                <p className="text-sm">
                  <b className="text-green">Confirmed</b> {dateTime(s.pod.verified_at)}: received by {s.pod.receiver}, code checked, signed
                  {s.pod.signature_path && (
                    <>
                      {" "}
                      (
                      <a className="font-bold text-sea underline" target="_blank" href={fileHref(s.pod.signature_path) ?? undefined}>
                        signature
                      </a>
                      ,{" "}
                      <a className="font-bold text-sea underline" target="_blank" href={fileHref(s.pod.photo_path) ?? undefined}>
                        photo
                      </a>
                      )
                    </>
                  )}
                  . Recorded by {s.pod.by}.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  <ActionForm action={sendDeliveryCodeAction} submit={s.pod?.otp_sent_at ? "Send a new code" : "Send the delivery code to the client"} btn="btn-ghost !py-2">
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <p className="text-sm text-ink-2">
                      Send it when the {s.cargo ? "truck" : "car"} sets off. The client gives the 6-digit code to the driver only once they have checked the delivery.
                      {s.pod?.otp_sent_at ? ` Last sent ${dateTime(s.pod.otp_sent_at)}.` : ""}
                    </p>
                  </ActionForm>
                  {s.pod?.otp_sent_at && (
                    <ActionForm action={confirmDeliveryAction} submit="Confirm delivery">
                      <input type="hidden" name="shipment_id" value={s.id} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input name="code" inputMode="numeric" maxLength={6} className="input" placeholder="6-digit code from the receiver" />
                        <input name="receiver" className="input" placeholder="Receiver's full name" />
                      </div>
                      <SignaturePad />
                      <label className="text-sm font-bold">
                        Photo of the handover
                        <input type="file" name="photo" accept="image/*" capture="environment" className="input mt-1" />
                      </label>
                      <input name="note" className="input" placeholder="Condition notes (optional)" />
                    </ActionForm>
                  )}
                </div>
              )}
            </Card>
          )}

          {can(me.role, "stages.complete") && (
            <Card title="Move the file on" tone="border-green ring-2 ring-green/20">
              {!next ? (
                <p className="text-sm text-ink-2">All stages complete.</p>
              ) : (
                <ActionForm action={completeStageAction} submit={`Complete stage ${next.no}`} btn="btn-primary">
                  <input type="hidden" name="shipment_id" value={s.id} />
                  <input type="hidden" name="expected_stage" value={next.no} />
                  <p className="text-sm">
                    Next: <b>Stage {next.no} · {next.title}</b> <span className="text-ink-2">({next.party})</span>
                  </p>
                  {unmet.length > 0 && (
                    <div className="rounded-lg bg-amber/15 px-3 py-2 text-sm">
                      <b>Before this stage:</b>
                      <ul className="list-disc pl-5">
                        {unmet.map((u) => (
                          <li key={u}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {unmet.length > 0 && can(me.role, "stages.override") && next.key !== "firm_quote" && <OverrideToggle unmet={unmet} />}
                  <label className="field">
                    Note the client sees
                    <textarea name="note" className="input" rows={2} required />
                  </label>
                  <label className="field">
                    Proof ({next.proof})
                    <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
                  </label>
                  {next.key === "sailed" && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="field">
                        Vessel
                        <input name="vessel" className="input" />
                      </label>
                      <label className="field">
                        Shipping line
                        <input name="shipping_line" className="input" defaultValue={s.shipping_line ?? ""} />
                      </label>
                      <label className="field">
                        Bill of lading no.
                        <input name="bl_number" className="input" defaultValue={s.bl_number ?? ""} />
                      </label>
                      <label className="field">
                        ETA Lagos
                        <input name="eta" type="date" className="input" />
                      </label>
                    </div>
                  )}
                  {next.key === "arrived" && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="field">
                        Terminal
                        <select name="terminal" className="input" defaultValue={s.terminal ?? ""}>
                          <option value="">Choose</option>
                          {Object.keys(pt.terminals).map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Discharge (arrival) date
                        <input name="arrived_at" type="date" className="input" />
                      </label>
                    </div>
                  )}
                  {billDefault && next.pay && (
                    <div className="rounded-xl border border-amber bg-amber/10 p-3">
                      <p className="mb-2 text-xs font-extrabold tracking-wider uppercase">Bill payment {next.pay} with this stage</p>
                      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
                        <label className="field">
                          Amount (₦)
                          <input name="bill_amount" type="number" min={0} defaultValue={billDefault.amount} className="input" />
                        </label>
                        <label className="field">
                          What it covers
                          <input name="bill_label" defaultValue={billDefault.label} className="input" />
                        </label>
                      </div>
                      <p className="mt-1 text-xs text-ink-2">{next.key === "paar" ? "Use the exact duty on the PAAR (attach the PAAR as proof)." : "Pre-filled from the quote. Set 0 to skip."}</p>
                    </div>
                  )}
                  {s.delay_reason && (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="clear_delay" className="size-4 accent-green" /> The delay is over
                    </label>
                  )}
                </ActionForm>
              )}
            </Card>
          )}

          {can(me.role, "updates.post") && (
            <Card title="Post an update, issue or delay">
              <div className="mb-3 flex flex-wrap gap-2">
                {s.status === "issue" && (
                  <form action={resolveIssueAction}>
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <button className="rounded-lg bg-amber px-3 py-1.5 text-xs font-extrabold">Mark issue resolved</button>
                  </form>
                )}
                {s.delay_reason && (
                  <form action={resolveIssueAction}>
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <input type="hidden" name="what" value="delay" />
                    <button className="rounded-lg bg-amber px-3 py-1.5 text-xs font-extrabold">Clear the delay</button>
                  </form>
                )}
              </div>
              <ActionForm action={addUpdateAction} submit="Post to the client">
                <input type="hidden" name="shipment_id" value={s.id} />
                <div className="flex flex-wrap gap-4 text-sm font-semibold">
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="kind" value="update" defaultChecked className="accent-green" /> Update
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="kind" value="issue" className="accent-amber" /> Issue (client action needed)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="kind" value="delay" className="accent-amber" /> Delay
                  </label>
                </div>
                <textarea name="note" className="input" rows={2} placeholder="e.g. Exam booked for Tuesday" required />
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="field">
                    For a delay: responsible
                    <select name="delay_party" className="input" defaultValue="">
                      <option value="">–</option>
                      {["Nigeria Customs", "Shipping line", "Terminal", "Our US partner", "Clear Now Now", "Client (payment or documents)", "Bank (Form M)", "Weather or port congestion"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Revised date
                    <input name="revised_eta" type="date" className="input" />
                  </label>
                </div>
                <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" />
              </ActionForm>
            </Card>
          )}

          {(can(me.role, "payments.confirm") || can(me.role, "bills.raise") || can(me.role, "refunds.request")) && (
            <Card title="Money on this file">
              {L && (
                <dl className="mb-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-mist p-2">
                    <dt className="text-xs text-ink-2">Received</dt>
                    <dd className="font-extrabold">{ngn(L.received)}</dd>
                  </div>
                  <div className="rounded-lg bg-mist p-2">
                    <dt className="text-xs text-ink-2">Outstanding</dt>
                    <dd className="font-extrabold">{ngn(L.outstanding)}</dd>
                  </div>
                  <div className="rounded-lg bg-mist p-2">
                    <dt className="text-xs text-ink-2">Owed to suppliers</dt>
                    <dd className="font-extrabold">{ngn(L.supplierOwed)}</dd>
                  </div>
                  <div className="rounded-lg bg-mist p-2">
                    <dt className="text-xs text-ink-2">Our fee earned</dt>
                    <dd className="font-extrabold">{ngn(L.feeEarned)}</dd>
                  </div>
                </dl>
              )}

              {can(me.role, "payments.confirm") && due.length > 0 && (
                <details className="mb-3 rounded-xl border border-line p-3" open>
                  <summary className="cursor-pointer font-bold">Confirm a bank transfer (needs a second approver)</summary>
                  {due.map((p) => (
                    <ActionForm key={p.id} action={submitTransferAction} submit="Submit for approval" className="mt-3 border-t border-line pt-3">
                      <input type="hidden" name="payment_id" value={p.id} />
                      <p className="text-sm">
                        <b>{p.kind === "stage" ? `Payment ${p.pay_stage}` : "Extra"}</b> · {p.label} · {ngn(p.amount_ngn)}
                      </p>
                      <input name="bank_reference" className="input" placeholder="Bank transfer reference" required />
                      <label className="field">
                        Bank statement line or receipt
                        <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
                      </label>
                    </ActionForm>
                  ))}
                </details>
              )}

              {can(me.role, "bills.raise") && (
                <details className="mb-3 rounded-xl border border-line p-3">
                  <summary className="cursor-pointer font-bold">Extra bill or Customs debit note</summary>
                  <ActionForm action={requestExtraBillAction} submit="Send for approval" className="mt-3">
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <div className="grid gap-2 sm:grid-cols-[auto_auto_1fr]">
                      <select name="kind" className="input" defaultValue="debit_note">
                        <option value="debit_note">Debit note</option>
                        <option value="extra">Other extra</option>
                      </select>
                      <select name="pay_stage" className="input" defaultValue="3">
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            With pay {n}
                          </option>
                        ))}
                      </select>
                      <input name="amount" type="number" min={1} className="input" placeholder="Amount ₦" required />
                    </div>
                    <input name="label" className="input" placeholder="What it is, e.g. Customs debit note DN-2026-0042" required />
                    <textarea name="reason" className="input" rows={2} placeholder="Why it is needed (the client sees this)" required />
                    <label className="field">
                      Official supporting document
                      <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name="contractual" className="mt-0.5 size-4 accent-green" />
                      <span>The signed agreement already allows this charge. Untick and the client must approve it in the portal first. Debit notes are always allowed.</span>
                    </label>
                  </ActionForm>
                </details>
              )}

              {can(me.role, "costs.record") && lineChoices.length > 0 && (
                <details className="mb-3 rounded-xl border border-line p-3">
                  <summary className="cursor-pointer font-bold">Record a real cost (with receipt)</summary>
                  <ActionForm action={recordActualAction} submit="Send for approval" className="mt-3">
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <select name="line_key" className="input">
                      {lineChoices.map((l) => (
                        <option key={l.key} value={l.key}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input name="amount" type="number" min={0} className="input" placeholder="Actual ₦" required />
                      <input name="supplier" className="input" placeholder="Supplier or authority paid" required />
                    </div>
                    <input name="note" className="input" placeholder="Note (optional)" />
                    <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
                  </ActionForm>
                </details>
              )}

              {can(me.role, "payments.confirm") && b.actuals.some((a) => a.status === "approved" && !a.supplier_paid_at) && (
                <details className="mb-3 rounded-xl border border-line p-3">
                  <summary className="cursor-pointer font-bold">Pay a supplier (needs a second approver)</summary>
                  {b.actuals
                    .filter((a) => a.status === "approved" && !a.supplier_paid_at)
                    .map((a) => (
                      <ActionForm key={a.id} action={requestSupplierPaymentAction} submit="Submit for approval" className="mt-3 border-t border-line pt-3">
                        <input type="hidden" name="actual_id" value={a.id} />
                        <p className="text-sm">
                          {a.supplier} · {a.line_key} · <b>{ngn(a.amount_ngn)}</b>
                        </p>
                        <input name="reference" className="input" placeholder="Payment reference" required />
                      </ActionForm>
                    ))}
                </details>
              )}

              {can(me.role, "refunds.request") && (
                <details className="rounded-xl border border-line p-3">
                  <summary className="cursor-pointer font-bold">Refund</summary>
                  {L?.settled && L.clientBalance! > 0 && <p className="mt-2 text-sm font-semibold text-green">Final statement shows {ngn(L.clientBalance!)} owed back to the client.</p>}
                  <ActionForm action={requestRefundAction} submit="Send for approval" className="mt-3">
                    <input type="hidden" name="shipment_id" value={s.id} />
                    <input name="amount" type="number" min={1} className="input" placeholder="Amount ₦" defaultValue={L?.settled && L.clientBalance! > 0 ? L.clientBalance! : undefined} required />
                    <textarea name="reason" className="input" rows={2} placeholder="Reason, e.g. duty came in below the quote" required />
                  </ActionForm>
                  {can(me.role, "approvals.finance") &&
                    b.refunds
                      .filter((r) => r.status === "approved")
                      .map((r) => (
                        <ActionForm key={r.id} action={markRefundPaidAction} submit="Mark refund paid" className="mt-3 border-t border-line pt-3">
                          <input type="hidden" name="refund_id" value={r.id} />
                          <p className="text-sm">
                            Approved refund {ngn(r.amount_ngn)}: {r.reason}
                          </p>
                          <input name="reference" className="input" placeholder="Bank reference of the refund" required />
                        </ActionForm>
                      ))}
                </details>
              )}
            </Card>
          )}

          {b.approvals.length > 0 && (
            <Card title="Approvals on this file">
              <ul className="flex flex-col gap-2 text-sm">
                {b.approvals.map((a) => (
                  <li key={a.id} className="rounded-lg bg-mist px-3 py-2">
                    <p>
                      <b>{APPROVAL_LABEL[a.kind]}</b> · {a.summary}
                    </p>
                    <p className="text-xs text-ink-2">
                      Asked by {a.requested_name}, {dateTime(a.created_at)} ·{" "}
                      {a.status === "pending" ? <b className="text-[#8a5a00]">waiting</b> : `${a.status} by ${a.decided_name}, ${dateTime(a.decided_at)}${a.decision_note ? `: ${a.decision_note}` : ""}`}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="People and port time">
            {can(me.role, "shipments.assign") ? (
              <form action={assignAction} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input type="hidden" name="shipment_id" value={s.id} />
                <label className="field">
                  File owner
                  <select name="assigned_to" className="input" defaultValue={s.assigned_to ?? ""}>
                    <option value="">Unassigned</option>
                    {b.staff.filter((p) => p.active).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({ROLE_LABEL[p.role]})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Escalate to
                  <select name="escalation_owner" className="input" defaultValue={s.escalation_owner ?? ""}>
                    <option value="">Unassigned</option>
                    {b.staff.filter((p) => p.active).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({ROLE_LABEL[p.role]})
                      </option>
                    ))}
                  </select>
                </label>
                <button className="btn-ghost self-end !py-2.5">Save</button>
              </form>
            ) : null}
            {can(me.role, "updates.post") && (
              <ActionForm action={portTimesAction} submit="Save port time">
                <input type="hidden" name="shipment_id" value={s.id} />
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="field">
                    Terminal free days
                    <input name="free_days_terminal" type="number" min={0} className="input" defaultValue={s.free_days_terminal ?? ""} placeholder={String(pt.terminals[s.terminal ?? ""] ?? "")} />
                  </label>
                  <label className="field">
                    Line free days
                    <input name="free_days_line" type="number" min={0} className="input" defaultValue={s.free_days_line ?? ""} placeholder={String(pt.line_free_days)} />
                  </label>
                  <label className="field">
                    Empty container returned
                    <input name="container_returned_at" type="date" className="input" defaultValue={s.container_returned_at?.slice(0, 10) ?? ""} />
                  </label>
                </div>
              </ActionForm>
            )}
            <div className="mt-4 border-t border-line pt-3 text-sm">
              <p className="font-bold">{b.owner?.full_name}</p>
              <p>{b.owner?.email}</p>
              <p>
                {b.owner?.phone}
                {b.owner?.whatsapp_opt_in ? " · WhatsApp opted in" : ""}
              </p>
              <p className="mt-1 text-ink-2">Importer on file: {s.consignee_name}</p>
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <WhatsNext s={s} b={b} />
          <FirmQuotePanel s={s} b={b} canDecide={false} />
          <PaymentsPanel b={b} canPay={false} staff />
          <PaymentSchedule s={s} b={b} />
          <QuoteVsActual s={s} b={b} staff />
          <Messages s={s} b={b} me={me} />
          <Documents s={s} b={b} canUpload={can(me.role, "docs.sensitive")} me={me} />
          <StageTimeline
            s={s}
            b={b}
            staff
            correctForm={
              can(me.role, "stages.correct")
                ? (e) => (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer font-bold text-sea">Correct this record</summary>
                      <ActionForm action={correctStageAction} submit="Save correction" className="mt-2">
                        <input type="hidden" name="event_id" value={e.id} />
                        <textarea name="note" className="input text-sm" rows={2} defaultValue={e.note} required />
                        <input name="reason" className="input text-sm" placeholder="Why it is being corrected" required />
                        <input name="file" type="file" accept="application/pdf,image/*" className="input !py-1.5 text-xs" />
                      </ActionForm>
                    </details>
                  )
                : undefined
            }
          />
          <Summary s={s} b={b} />
          {b.quote?.indicative && (
            <p className="rounded-xl bg-amber/15 px-4 py-3 text-xs">
              Booked from an indicative quote: {(b.quote.warnings ?? []).join(" ")} Rate version {b.quote.rate_version}.{" "}
              {b.quote.fx_snapshot && `Customs ₦${b.quote.fx_snapshot.customs}, customer ₦${b.quote.fx_snapshot.customer}, supplier ₦${b.quote.fx_snapshot.supplier} per US$.`}
            </p>
          )}
          {b.documents.length > 0 && <p className="text-xs text-ink-2">Every opening of an ID or tax document is logged. Links expire after 10 minutes. Created {date(s.created_at)}.</p>}
          {void fileHref}
        </div>
      </div>
    </div>
  );
}
