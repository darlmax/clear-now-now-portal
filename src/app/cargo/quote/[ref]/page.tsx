import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { bookCargoAction } from "@/app/actions/cargo";
import { ActionForm } from "@/components/AdminControls";
import { Agreement } from "@/components/Agreement";
import { getUser } from "@/lib/auth";
import { CONTAINER_LABEL } from "@/lib/file-title";
import { AGREEMENT_VERSION } from "@/lib/config";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { getConfig } from "@/lib/settings";
import { payStagesFor, SERVICE_LABEL, weDeliver } from "@/lib/stages";

export const metadata = { title: "Your container quote" };

export default async function CargoQuotePage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const q = await db.get("quotes", { ref });
  if (!q?.cargo_enquiry_id) notFound();
  const e = await db.get("cargo_enquiries", { id: q.cargo_enquiry_id });
  if (!e || e.quote_id !== q.id) notFound();
  const existing = await db.get("shipments", { quote_id: q.id });
  if (existing) redirect(`/shipments/${existing.id}`);
  const user = await getUser();
  const [company, insurance, policies, services] = await Promise.all([getConfig("company"), getConfig("insurance"), getConfig("policies"), getConfig("services")]);
  const service = q.input.service;
  const pay = payStagesFor(service);
  const expired = new Date(q.expires_at) < new Date();
  const fee = q.lines.find((l) => l.key === "our_fee");
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <p className="label-muted">Container quote {q.ref} · enquiry {e.ref}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Your cargo quote, line by line</h1>
      <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 bg-mist p-4">
        <div>
          <p className="font-extrabold">
            {CONTAINER_LABEL[e.container]}: {e.commodity.slice(0, 80)}
          </p>
          <p className="text-sm text-ink-2">
            {SERVICE_LABEL[service]} · priced by our licensed agent · held until {date(q.expires_at)}
          </p>
        </div>
        <p className="text-2xl font-extrabold">{ngn(q.total_ngn)}</p>
      </div>
      <div className="card mt-4 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-navy text-left text-white">
            <tr>
              <th className="px-3 py-2">What it is for</th>
              <th className="px-3 py-2">Paid with</th>
              <th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {q.lines.map((l) => (
              <tr key={l.key} className="border-t border-line">
                <td className="px-3 py-2">
                  {l.label}
                  <span className="block text-xs text-ink-2">{l.payee === "company" ? "Our fee" : "Passed through at cost, with receipts"}</span>
                </td>
                <td className="px-3 py-2 text-xs">{l.pay === "1+4" ? `${pay[1].short} and ${pay[4].short}` : pay[l.pay].title}</td>
                <td className="px-3 py-2 text-right font-bold">{ngn(l.ngn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-2">
        Duty follows the PAAR Customs issues, and port and shipping-line charges follow the real invoices: any saving comes back to you on your final statement. Our fee is {ngn(fee?.ngn ?? 0)}, split between booking and the last payment.
      </p>
      {expired ? (
        <p className="card mt-5 p-5 font-bold">This quote has expired. Reply to our email and we&apos;ll re-price it at today&apos;s rates.</p>
      ) : !user ? (
        <p className="card mt-5 p-5">
          <Link href={`/login?next=/cargo/quote/${q.ref}`} className="font-bold text-sea underline">
            Sign in or create your account
          </Link>{" "}
          with {e.email} to accept this quote.
        </p>
      ) : (
        <div className="card mt-5 p-5">
          <ActionForm action={bookCargoAction} submit="Accept the quote and open my file" btn="btn-primary">
            <input type="hidden" name="ref" value={q.ref} />
            <input type="hidden" name="agree_version" value={AGREEMENT_VERSION} />
            <label className="text-sm font-bold">
              Importer&apos;s name, exactly as on the bill of lading
              <input name="consignee_name" defaultValue={user.full_name} className="input mt-1" />
            </label>
            <label className="text-sm font-bold">
              Phone
              <input name="phone" defaultValue={user.phone} className="input mt-1" />
            </label>
            <label className="text-sm font-bold">
              Bill of lading number (if you have it)
              <input name="bl_number" className="input mt-1" />
            </label>
            {weDeliver(service) && (
              <label className="text-sm font-bold">
                Delivery address
                <input name="delivery_address" className="input mt-1" />
              </label>
            )}
            <details className="rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-sm font-bold text-sea">Read the service agreement</summary>
              <div className="mt-2">
                <Agreement version={AGREEMENT_VERSION} service={service} company={company} insurance={insurance} policies={policies} boundary={services[service]} />
              </div>
            </details>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" name="agree" value="1" /> I have read and accept the service agreement (version {AGREEMENT_VERSION}).
            </label>
          </ActionForm>
        </div>
      )}
    </div>
  );
}
