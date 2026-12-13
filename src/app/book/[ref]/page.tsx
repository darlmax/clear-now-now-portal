import { notFound, redirect } from "next/navigation";
import { Agreement } from "@/components/Agreement";
import { BookForm } from "@/components/BookForm";
import { getUser, requireUser } from "@/lib/auth";
import { AGREEMENT_VERSION } from "@/lib/config";
import { db } from "@/lib/db";
import { date, ngn } from "@/lib/format";
import { getConfig } from "@/lib/settings";
import { isClearing, SERVICE_LABEL, weDeliver } from "@/lib/stages";

export const metadata = { title: "Book your quote" };

export default async function BookPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  // Most people booking a quote are new: send them to create an account first (sign in is one tap from there).
  if (!(await getUser())) redirect(`/signup?next=${encodeURIComponent(`/book/${ref}`)}`);
  const user = await requireUser(`/book/${ref}`);
  const q = await db.get("quotes", { ref });
  if (!q) notFound();
  const existing = await db.get("shipments", { quote_id: q.id });
  if (existing) redirect(`/shipments/${existing.id}`);
  const [zone, company, insurance, policies, services] = await Promise.all([
    db.get("delivery_zones", { id: q.input.delivery_zone_id }),
    getConfig("company"),
    getConfig("insurance"),
    getConfig("policies"),
    getConfig("services"),
  ]);
  const service = q.input.service;
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <p className="label-muted">Book quote {q.ref}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Confirm the importer and the car</h1>
      <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 bg-mist p-4">
        <div>
          <p className="font-extrabold">
            {q.input.year} {q.input.make} {q.input.model}
          </p>
          <p className="text-sm text-ink-2">
            {SERVICE_LABEL[service]} · {q.input.method === "roro" ? "RoRo" : "Container"} · held until {date(q.expires_at)}
            {q.indicative && " · indicative"}
          </p>
        </div>
        <p className="text-2xl font-extrabold">{ngn(q.total_ngn)}</p>
      </div>
      {(q.review ?? []).length > 0 && (
        <p className="mt-4 rounded-xl bg-sea/5 px-4 py-3 text-sm">Our licensed agent will check this car before anything beyond booking is charged: {(q.review ?? []).join(" ")}</p>
      )}
      <div className="card mt-4 p-5">
        <BookForm
          quoteRef={q.ref}
          delivers={weDeliver(service)}
          clearing={isClearing(service)}
          agreementVersion={AGREEMENT_VERSION}
          agreement={<Agreement version={AGREEMENT_VERSION} service={service} company={company} insurance={insurance} policies={policies} boundary={services[service]} />}
          defaults={{ name: user.full_name, phone: user.phone, vin: q.input.vin, zone: zone?.name ?? "", bl: q.input.bl_number }}
        />
      </div>
    </div>
  );
}
