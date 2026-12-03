import Link from "next/link";
import { db } from "@/lib/db";
import { date, daysBetween, ngn } from "@/lib/format";
import { stagesFor, stageTitle } from "@/lib/stages";

export const metadata = { title: "Admin · Shipments" };

const FILTERS = [
  ["all", "All open"],
  ["issue", "Issue raised"],
  ["due", "Payment due"],
  ["port", "In port"],
  ["done", "Completed"],
] as const;

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "all" } = await searchParams;
  const [ships, due, profiles] = await Promise.all([db.list("shipments", { order: ["updated_at", "desc"] }), db.list("payments", { where: { status: "due" } }), db.list("profiles")]);
  const dueIds = new Set(due.map((p) => p.shipment_id));
  const list = ships.filter((s) =>
    f === "issue" ? s.status === "issue" : f === "due" ? dueIds.has(s.id) : f === "port" ? s.current_stage >= 9 && s.current_stage < 13 && s.status !== "completed" : f === "done" ? s.status === "completed" : s.status !== "completed" && s.status !== "cancelled",
  );
  const count = (k: string) =>
    k === "issue" ? ships.filter((s) => s.status === "issue").length : k === "due" ? dueIds.size : k === "port" ? ships.filter((s) => s.current_stage >= 9 && s.current_stage < 13 && s.status !== "completed").length : k === "done" ? ships.filter((s) => s.status === "completed").length : ships.filter((s) => s.status !== "completed" && s.status !== "cancelled").length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Shipments</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={`/admin?f=${k}`} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${f === k ? "bg-navy text-white" : "bg-mist text-navy hover:bg-line"}`}>
            {label} · {count(k)}
          </Link>
        ))}
      </div>
      <div className="card mt-5 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-mist text-left text-xs text-ink-2">
            <tr>
              <th className="px-4 py-2.5">File</th>
              <th className="px-4 py-2.5">Client</th>
              <th className="px-4 py-2.5">Stage</th>
              <th className="px-4 py-2.5">Port clock</th>
              <th className="px-4 py-2.5">Owed</th>
              <th className="px-4 py-2.5">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-2">
                  Nothing here.
                </td>
              </tr>
            )}
            {list.map((s) => {
              const owner = profiles.find((p) => p.id === s.user_id);
              const owed = due.filter((p) => p.shipment_id === s.id).reduce((a, p) => a + p.amount_ngn, 0);
              const clock = s.arrived_at && s.current_stage < 13 ? daysBetween(s.arrived_at, new Date()) : null;
              return (
                <tr key={s.id} className="hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/shipments/${s.id}`} className="font-bold text-sea underline">
                      {s.ref}
                    </Link>
                    <p className="text-xs text-ink-2">
                      {s.vehicle.year} {s.vehicle.make} {s.vehicle.model}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {owner?.full_name}
                    <p className="text-xs text-ink-2">{owner?.phone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold">
                      {s.current_stage}/{stagesFor(s.service).length}
                    </span>{" "}
                    {stageTitle(s.service, s.current_stage)}
                    {s.status === "issue" && <span className="ml-2 rounded bg-amber px-1.5 py-0.5 text-[11px] font-extrabold">ISSUE</span>}
                  </td>
                  <td className={`px-4 py-3 font-bold ${clock !== null && clock > 14 ? "text-danger" : ""}`}>{clock !== null ? `Day ${clock}` : "–"}</td>
                  <td className="px-4 py-3">{owed ? ngn(owed) : "–"}</td>
                  <td className="px-4 py-3 text-ink-2">{date(s.updated_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
