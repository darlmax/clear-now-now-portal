import Link from "next/link";
import { notFound } from "next/navigation";
import { markPaidAction, resolveIssueAction } from "@/app/actions/admin";
import { ActualForm, BillForm, CompleteStageForm, FirmQuoteForm, UpdateForm } from "@/components/AdminControls";
import { Documents, FirmQuotePanel, Messages, PaymentsPanel, QuoteVsActual, ShipmentHeader, StageTimeline } from "@/components/ShipmentView";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ngn } from "@/lib/format";
import { baselineLines, loadShipmentBundle } from "@/lib/portal";
import { billFromQuote } from "@/lib/quote";
import { PAY_STAGES, stagesFor } from "@/lib/stages";

export const metadata = { title: "Admin · Shipment" };

export default async function AdminShipment({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const s = await db.get("shipments", { id });
  if (!s) notFound();
  const b = await loadShipmentBundle(s);
  const stages = stagesFor(s.service);
  const next = stages.find((x) => x.no === s.current_stage + 1) ?? null;
  const unpaid = b.payments.filter((p) => p.status === "due");
  const billDefault =
    next?.pay && b.quote && !b.payments.some((p) => p.pay_stage === next.pay)
      ? { amount: billFromQuote(baselineLines(s, b.quote.lines), next.pay, s.service), label: PAY_STAGES[next.pay].covers }
      : null;
  const threshold = Number((await db.get("rate_settings", { key: "reprice_threshold_pct" }))?.value ?? 5);
  const showFirm = b.quote && s.current_stage < 3;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/admin" className="text-sm font-bold text-sea">
        ← All shipments
      </Link>
      <div className="mt-3">
        <ShipmentHeader s={s} total={stages.length} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          {showFirm && b.quote && (
            <section className="card p-5">
              <h2 className="mb-1 text-lg font-extrabold">Stage 3 · Firm quote</h2>
              <p className="mb-3 text-sm text-ink-2">
                After the documents and car are checked, enter the real figures for each line.{" "}
                {s.firm_status === "awaiting_client" && <b>Sent, waiting for the client to accept. </b>}
                {s.firm_status === "accepted" && <b>Confirmed. You can complete stage 3. </b>}
                {s.firm_status === "declined" && <b>The client declined. Call them, then send a revised figure. </b>}
              </p>
              <FirmQuoteForm
                shipmentId={s.id}
                lines={b.quote.lines}
                total={b.quote.total_ngn}
                threshold={threshold}
                current={s.firm_lines ? Object.fromEntries(s.firm_lines.map((l) => [l.key, l.ngn])) : null}
              />
            </section>
          )}
          <section className="card border-green p-5 ring-2 ring-green/20">
            <h2 className="mb-3 text-lg font-extrabold">Move the file on</h2>
            <CompleteStageForm shipmentId={s.id} next={next} billDefault={billDefault} previousUnpaid={unpaid.length > 0} />
          </section>
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Post an update or issue</h2>
              {s.status === "issue" && (
                <form action={resolveIssueAction}>
                  <input type="hidden" name="shipment_id" value={s.id} />
                  <button className="rounded-lg bg-amber px-3 py-1.5 text-xs font-extrabold">Mark issue resolved</button>
                </form>
              )}
            </div>
            <UpdateForm shipmentId={s.id} />
          </section>
          {unpaid.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-extrabold">Confirm a bank transfer</h2>
              <ul className="flex flex-col gap-2">
                {unpaid.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      Pay {p.pay_stage} · {ngn(p.amount_ngn)}
                    </span>
                    <form action={markPaidAction}>
                      <input type="hidden" name="payment_id" value={p.id} />
                      <button className="btn-ghost !py-1.5 text-xs">Mark paid</button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-extrabold">Extra bill</h2>
            <BillForm shipmentId={s.id} />
          </section>
          {b.quote && (
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-extrabold">Record a real cost</h2>
              <ActualForm shipmentId={s.id} lines={baselineLines(s, b.quote.lines)} />
            </section>
          )}
          <section className="card p-5 text-sm">
            <h2 className="mb-2 text-lg font-extrabold">Client</h2>
            <p className="font-bold">{b.owner?.full_name}</p>
            <p>{b.owner?.email}</p>
            <p>{b.owner?.phone}</p>
            <p className="mt-2 text-ink-2">Importer on file: {s.consignee_name}</p>
            <p className="text-ink-2">Deliver to: {s.delivery_address}</p>
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <FirmQuotePanel s={s} b={b} canDecide={false} />
          <PaymentsPanel b={b} canPay={false} />
          <QuoteVsActual s={s} b={b} />
          <Messages s={s} b={b} me={admin} />
          <Documents s={s} b={b} canUpload />
          <StageTimeline s={s} b={b} />
        </div>
      </div>
    </div>
  );
}
