import { fileTitle } from "@/lib/file-title";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { shipmentLedger } from "@/lib/finance";
import { foreignOf, money, rateText } from "@/lib/currency";
import { date, ngn } from "@/lib/format";
import { baselineLinesPure } from "@/lib/lines";
import { getShipmentFor, loadShipmentBundle } from "@/lib/portal";
import { isStaff } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Statement" };

export default async function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/shipments/${id}/statement`);
  const s = await getShipmentFor(user, id);
  if (!s) notFound();
  const staff = isStaff(user.role);
  const [b, company, policies] = await Promise.all([loadShipmentBundle(s, { forClient: true }), getConfig("company"), getConfig("policies")]);
  const L = shipmentLedger(s, b.quote, b.payments, b.actuals, b.refunds);
  const base = baselineLinesPure(s, b.quote?.lines);
  const abroad = (key: string) => {
    const l = base.find((x) => x.key === key);
    const f = l && foreignOf(l, s.firm_status === "accepted" ? undefined : b.quote?.fx_rate);
    return f ? <span className="block text-[11px] text-ink-2">{money(f.amt, f.cur)} at {rateText(f.rate, f.cur)}</span> : null;
  };
  const paid = b.payments.filter((p) => p.status === "paid");
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={staff ? `/admin/shipments/${s.id}` : `/shipments/${s.id}`} className="text-sm font-bold text-sea">
          ← Back to {s.ref}
        </Link>
        <PrintButton />
      </div>
      <div className="card mt-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <Logo />
          <div className="text-right text-xs text-ink-2">
            <p className="font-bold text-ink">{company.legal_name}</p>
            <p>{company.address}</p>
            <p>CAC {company.cac_number}</p>
          </div>
        </div>
        <h1 className="mt-5 text-2xl font-extrabold">{L.settled ? "Final statement" : "Statement so far"}</h1>
        <p className="text-sm text-ink-2">
          {s.ref} · {fileTitle(s)} · {s.cargo ? `Container ${s.cargo.container_no || "number to follow"}` : `VIN ${s.vehicle.vin}`} · {SERVICE_LABEL[s.service]} · importer {s.consignee_name} · {date(new Date().toISOString())}
        </p>
        {!L.settled && <p className="mt-3 rounded-lg bg-amber/15 px-3 py-2 text-sm">Some costs are not final yet. Lines without an actual figure still use the quoted amount.</p>}

        <h2 className="mt-6 font-extrabold">Quoted against actual</h2>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-xs text-ink-2">
            <tr>
              <th className="py-1.5">Item</th>
              <th className="py-1.5 text-right">Quoted</th>
              <th className="py-1.5 text-right">Actual</th>
              <th className="py-1.5 text-right">Difference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {L.rows.map((r) => (
              <tr key={r.key}>
                <td className="py-1.5 pr-2">
                  {r.label}
                  {r.payee === "company" && <span className="ml-1 text-xs text-ink-2">(our fee)</span>}
                </td>
                <td className="py-1.5 text-right">
                  {ngn(r.quoted)}
                  {abroad(r.key)}
                </td>
                <td className="py-1.5 text-right">{r.actual == null ? "–" : ngn(r.actual)}</td>
                <td className={`py-1.5 text-right ${(r.variance ?? 0) < 0 ? "text-green" : (r.variance ?? 0) > 0 ? "text-danger" : ""}`}>{r.variance == null ? "–" : r.variance === 0 ? "0" : `${r.variance > 0 ? "+" : ""}${ngn(r.variance)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="mt-6 font-extrabold">Payments</h2>
        <ul className="mt-2 divide-y divide-line text-sm">
          {paid.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-1.5">
              <span>
                {p.label} · {date(p.paid_at)} · ref {p.bank_reference ?? p.reference}
              </span>
              <span className="font-bold">{ngn(p.amount_ngn)}</span>
            </li>
          ))}
          {b.refunds
            .filter((r) => r.status === "paid")
            .map((r) => (
              <li key={r.id} className="flex justify-between gap-3 py-1.5 text-green">
                <span>
                  Refund · {date(r.paid_at)} · {r.reason}
                </span>
                <span className="font-bold">−{ngn(r.amount_ngn)}</span>
              </li>
            ))}
        </ul>

        <dl className="mt-6 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl bg-mist p-4 text-sm">
          <dt>Paid by you</dt>
          <dd className="text-right font-bold">{ngn(L.received)}</dd>
          <dt>Refunded to you</dt>
          <dd className="text-right font-bold">{ngn(L.refunded)}</dd>
          <dt>Third-party costs (duty, freight, port, delivery)</dt>
          <dd className="text-right font-bold">{ngn(L.settled ? L.passActual : L.passQuoted)}</dd>
          <dt>Our fee</dt>
          <dd className="text-right font-bold">{ngn(L.fee)}</dd>
          <dt>Still to pay</dt>
          <dd className="text-right font-bold">{ngn(L.outstanding)}</dd>
          {L.settled && (
            <>
              <dt className="border-t border-line pt-1 font-extrabold">{(L.clientBalance ?? 0) >= 0 ? "Owed back to you" : "Owed by you"}</dt>
              <dd className="border-t border-line pt-1 text-right text-lg font-extrabold">{ngn(Math.abs(L.clientBalance ?? 0))}</dd>
            </>
          )}
        </dl>
        <p className="mt-3 text-xs text-ink-2">{policies.savings}</p>
      </div>
    </div>
  );
}
