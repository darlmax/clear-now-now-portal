import { CargoForm } from "@/components/CargoForm";
import { getUser } from "@/lib/auth";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "Container cargo enquiry" };

export default async function CargoPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const u = await getUser();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="label-muted">Container cargo</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Shipping or clearing a container?</h1>
      <p className="mt-2 text-ink-2">
        {(await pagesText()).cargo_intro}
      </p>
      <div className="card mt-6 p-5">
        <CargoForm name={u?.full_name ?? ""} email={u?.email ?? ""} phone={u?.phone ?? ""} service={service} />
      </div>
    </div>
  );
}
