import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/ShipmentClient";
import { Documents, Messages, PaymentsPanel, QuoteVsActual, ShipmentHeader, StageTimeline, Summary } from "@/components/ShipmentView";
import { requireUser } from "@/lib/auth";
import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";
import { getShipmentFor, loadShipmentBundle } from "@/lib/portal";
import { stagesFor } from "@/lib/stages";

export const metadata = { title: "Track my car" };

export default async function ShipmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ booked?: string; paid?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/shipments/${id}`);
  const s = await getShipmentFor(user, id);
  if (!s) notFound();
  const b = await loadShipmentBundle(s);
  const total = stagesFor(s.service).length;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <LiveRefresh shipmentId={s.id} supabase={DEMO_MODE ? null : { url: SUPABASE_URL, key: SUPABASE_ANON_KEY }} />
      {sp.booked && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Booked. Your file is open at stage 1. Upload your documents below to start the checks.</p>}
      {sp.paid && <p className="mb-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Payment received. Thank you.</p>}
      <ShipmentHeader s={s} total={total} />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <PaymentsPanel b={b} canPay={user.id === s.user_id} />
          <StageTimeline s={s} b={b} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <QuoteVsActual s={s} b={b} />
          <Messages s={s} b={b} me={user} />
          <Documents s={s} b={b} canUpload />
          <Summary s={s} b={b} />
        </div>
      </div>
    </div>
  );
}
