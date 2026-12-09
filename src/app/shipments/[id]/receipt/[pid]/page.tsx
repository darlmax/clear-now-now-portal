import { fileTitle } from "@/lib/file-title";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn } from "@/lib/format";
import { getShipmentFor } from "@/lib/portal";
import { payStagesFor } from "@/lib/stages";

export const metadata = { title: "Payment receipt" };

const METHOD = { paystack: "Paystack (card, transfer or USSD)", transfer: "Bank transfer, confirmed by our team", simulated: "Simulated (test, no money moved)" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  const user = await requireUser(`/shipments/${id}`);
  const s = await getShipmentFor(user, id);
  if (!s) notFound();
  const p = await db.get("payments", { id: pid });
  if (!p || p.shipment_id !== s.id || p.status !== "paid") notFound();
  const owner = await db.get("profiles", { id: s.user_id });
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="card p-8 print:border-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4">
          <Logo size={30} />
          <div className="text-right text-sm">
            <p className="text-xl font-extrabold">Receipt</p>
            <p className="text-ink-2">{p.reference}</p>
          </div>
        </div>
        <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-ink-2">Received from</dt>
          <dd className="font-semibold">{owner?.full_name}</dd>
          <dt className="text-ink-2">File</dt>
          <dd className="font-semibold">
            {s.ref} · {fileTitle(s)}
          </dd>
          <dt className="text-ink-2">VIN</dt>
          <dd className="font-mono">{s.vehicle.vin}</dd>
          <dt className="text-ink-2">For</dt>
          <dd className="font-semibold">
            {p.kind === "stage" ? payStagesFor(s.service)[p.pay_stage].title : p.kind === "debit_note" ? "Customs debit note" : "Extra charge"}: {p.label}
          </dd>
          <dt className="text-ink-2">Paid on</dt>
          <dd className="font-semibold">{dateTime(p.paid_at)}</dd>
          <dt className="text-ink-2">Method</dt>
          <dd className="font-semibold">
            {p.method ? METHOD[p.method] : "Paystack"}
            {p.bank_reference ? ` · bank ref ${p.bank_reference}` : ""}
          </dd>
        </dl>
        <p className="mt-8 border-t border-line pt-4 text-right text-2xl font-extrabold">{ngn(p.amount_ngn)}</p>
        <p className="mt-6 text-xs text-ink-2">
          Duty, levies and VAT are paid to Nigeria Customs through the bank; the official Customs receipt is on your file at the &ldquo;Duty paid&rdquo; stage. Statutory and third-party charges are passed on at
          cost.
        </p>
      </div>
      <div className="mt-4 text-center print:hidden">
        <PrintButton />
      </div>
    </div>
  );
}
