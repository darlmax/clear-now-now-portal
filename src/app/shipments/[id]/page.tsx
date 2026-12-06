import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/ShipmentClient";
import { Documents, FirmQuotePanel, Messages, PaymentsPanel, QuoteVsActual, ShipmentHeader, StageTimeline, Summary } from "@/components/ShipmentView";
import { requireUser } from "@/lib/auth";
import { SUPPORT_WHATSAPP } from "@/lib/config";
import { getShipmentFor, loadShipmentBundle } from "@/lib/portal";
import { stagesFor } from "@/lib/stages";

export const metadata = { title: "Track my car" };

export default async function ShipmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ booked?: string; paid?: string; payerror?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/shipments/${id}`);
  const s = await getShipmentFor(user, id);
  if (!s) notFound();
  const b = await loadShipmentBundle(s);
  const total = stagesFor(s.service).length;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <LiveRefresh />
      {sp.booked && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Booked. Your file is open at stage 1. Upload your documents below to start the checks.</p>}
      {sp.paid && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Payment received. Thank you.</p>}
      {sp.payerror && <p className="mb-4 rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">We couldn&apos;t open the payment page. Please try again in a minute, or message us.</p>}
      <ShipmentHeader s={s} total={total} />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <FirmQuotePanel s={s} b={b} canDecide={user.id === s.user_id} />
          <PaymentsPanel b={b} canPay={user.id === s.user_id} />
          <StageTimeline s={s} b={b} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <QuoteVsActual s={s} b={b} />
          <Messages s={s} b={b} me={user} />
          <Documents s={s} b={b} canUpload />
          <Summary s={s} b={b} />
          {SUPPORT_WHATSAPP && (
            <a
              className="btn-ghost text-center"
              href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hello Clear Now Now, about my file ${s.ref}: `)}`}
              target="_blank"
              rel="noopener"
            >
              Chat with us on WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
