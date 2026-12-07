import Link from "next/link";
import { notFound } from "next/navigation";
import { Agreement } from "@/components/Agreement";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { getShipmentFor } from "@/lib/portal";
import type { ConfigShape } from "@/lib/settings";
import { getConfig } from "@/lib/settings";
import { isStaff } from "@/lib/roles";

export const metadata = { title: "Your agreement" };

type Snap = { company: ConfigShape["company"]; insurance: ConfigShape["insurance"]; policies: ConfigShape["policies"]; boundary: ConfigShape["services"]["full"] };

export default async function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/shipments/${id}/agreement`);
  const s = await getShipmentFor(user, id);
  if (!s) notFound();
  const booked = (await db.list("audit_log", { where: { entity_id: s.id, action: "shipment.booked" } }))[0];
  const snap = (booked?.after as { agreement?: Snap } | null)?.agreement;
  const [company, insurance, policies, services] = snap ? [snap.company, snap.insurance, snap.policies, null] : await Promise.all([getConfig("company"), getConfig("insurance"), getConfig("policies"), getConfig("services")]);
  const boundary = snap ? snap.boundary : services![s.service];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={isStaff(user.role) ? `/admin/shipments/${s.id}` : `/shipments/${s.id}`} className="text-sm font-bold text-sea">
          ← Back to {s.ref}
        </Link>
        <PrintButton />
      </div>
      <h1 className="mt-4 text-2xl font-extrabold">Agreement for {s.ref}</h1>
      <p className="text-sm text-ink-2">
        Importer: {s.consignee_name} · accepted {s.agreed_at ? dateTime(s.agreed_at) : "before agreements were recorded"} · version {s.agreement_version ?? "not recorded"}
        {!snap && " · showing current wording (no snapshot stored for this file)"}
      </p>
      <div className="card mt-4 p-6">
        <Agreement version={s.agreement_version ?? "n/a"} service={s.service} company={company} insurance={insurance} policies={policies} boundary={boundary} />
      </div>
    </div>
  );
}
