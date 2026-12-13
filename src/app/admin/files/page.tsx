import { fileTitle } from "@/lib/file-title";
import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, daysBetween, ngn } from "@/lib/format";
import { getConfig } from "@/lib/settings";
import { SERVICE_LABEL, stageByKey, stagesFor, stageTitle } from "@/lib/stages";
import type { Shipment } from "@/lib/types";
import { PHASE_LABEL, PHASE_TONE, phaseOf } from "@/lib/phase";
import { clockLevel, portClock } from "@/lib/workflow";

export const metadata = { title: "Staff · Files" };

const FILTERS = [
  ["all", "All open"],
  ["mine", "Mine"],
  ["new", "New bookings"],
  ["docs", "Documents to check"],
  ["review", "Manual review"],
  ["issue", "Issue or delay"],
  ["due", "Payment due"],
  ["port", "In port"],
  ["done", "Completed"],
] as const;

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ f?: string; q?: string }>;
}) {
  const { f = "all", q = "" } = await searchParams;
  const me = await requirePerm("shipments.view", "/admin/files");
  const [ships, due, profiles, pt, docsPending] = await Promise.all([
    db.list("shipments", { order: ["updated_at", "desc"] }),
    db.list("payments", { where: { status: "due" } }),
    db.list("profiles"),
    getConfig("port_times"),
    db.list("documents", { where: { review_status: "pending" } }),
  ]);
  const docIds = new Set(docsPending.filter((d) => !d.purged_at).map((d) => d.shipment_id));
  const dueIds = new Set(due.map((p) => p.shipment_id));
  const open = (s: Shipment) =>
    s.status !== "completed" && s.status !== "cancelled";
  const inPort = (s: Shipment) => {
    const a = stageByKey(s.service, "arrived", s.cargo);
    return !!a && open(s) && s.current_stage >= a.no;
  };
  const test: Record<string, (s: Shipment) => boolean> = {
    all: open,
    mine: (s) =>
      open(s) && (s.assigned_to === me.id || s.escalation_owner === me.id),
    new: (s) => open(s) && s.current_stage <= 1,
    docs: (s) => open(s) && docIds.has(s.id),
    review: (s) =>
      s.review_status === "pending" || s.review_status === "rejected",
    issue: (s) => open(s) && (s.status === "issue" || !!s.delay_reason),
    due: (s) => dueIds.has(s.id),
    port: inPort,
    done: (s) => s.status === "completed",
  };
  const needle = q.trim().toLowerCase();
  const name = (id: string | null) =>
    profiles.find((p) => p.id === id)?.full_name;
  const list = ships
    .filter(test[f] ?? open)
    .filter(
      (s) =>
        !needle ||
        [
          s.ref,
          s.vehicle.vin,
          s.vehicle.make,
          s.vehicle.model,
          s.bl_number,
          name(s.user_id),
          s.consignee_name,
        ].some((x) => x?.toLowerCase().includes(needle)),
    );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Client files</h1>
        <form className="flex gap-2">
          <input type="hidden" name="f" value={f} />
          <input
            name="q"
            defaultValue={q}
            className="input !py-2"
            placeholder="Search ref, VIN, BL, name"
          />
          <button className="btn-ghost !py-2">Search</button>
        </form>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/files?f=${k}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${f === k ? "bg-navy text-white" : "bg-mist text-navy hover:bg-line"}`}
          >
            {label} · {ships.filter(test[k]).length}
          </Link>
        ))}
      </div>

      {list.length === 0 && (
        <p className="card mt-5 p-6 text-center text-ink-2">Nothing here.</p>
      )}

      {/* Phones: one card per file */}
      <ul className="mt-5 flex flex-col gap-3 md:hidden">
        {list.map((s) => {
          const owed = due
            .filter((p) => p.shipment_id === s.id)
            .reduce((a, p) => a + p.amount_ngn, 0);
          const clock = portClock(s, pt);
          return (
            <li key={s.id}>
              <Link
                href={`/admin/shipments/${s.id}`}
                className="card block p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-sea">{s.ref}</p>
                    <p className="text-sm">{fileTitle(s)}</p>
                    <p className="text-xs text-ink-2">
                      {name(s.user_id)} · {SERVICE_LABEL[s.service]}
                    </p>
                  </div>
                  <Flags s={s} />
                </div>
                <p className="mt-2 text-sm">
                  <b>
                    {s.current_stage}/{stagesFor(s.service, s.cargo).length}
                  </b>{" "}
                  {stageTitle(s.service, s.current_stage, s.cargo)}
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {owed > 0 && (
                    <span className="font-bold">Owed {ngn(owed)}</span>
                  )}
                  {clock && (
                    <span
                      className={
                        clockLevel(clock) === "late"
                          ? "font-bold text-danger"
                          : ""
                      }
                    >
                      Port day {clock.day}
                    </span>
                  )}
                  <span className="text-ink-2">
                    Owner: {name(s.assigned_to) ?? "unassigned"}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Larger screens: table */}
      {list.length > 0 && (
        <div className="card mt-5 hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-mist text-left text-xs text-ink-2">
              <tr>
                <th className="px-4 py-2.5">File</th>
                <th className="px-4 py-2.5">Client</th>
                <th className="px-4 py-2.5">Stage</th>
                <th className="px-4 py-2.5">Port clock</th>
                <th className="px-4 py-2.5">Owed</th>
                <th className="px-4 py-2.5">File owner</th>
                <th className="px-4 py-2.5">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((s) => {
                const owed = due
                  .filter((p) => p.shipment_id === s.id)
                  .reduce((a, p) => a + p.amount_ngn, 0);
                const clock = portClock(s, pt);
                return (
                  <tr key={s.id} className="hover:bg-mist/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/shipments/${s.id}`}
                        className="font-bold text-sea underline"
                      >
                        {s.ref}
                      </Link>
                      <p className="text-xs text-ink-2">
                        {fileTitle(s)} · {SERVICE_LABEL[s.service]}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {name(s.user_id)}
                      <p className="text-xs text-ink-2">
                        {profiles.find((p) => p.id === s.user_id)?.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold ${PHASE_TONE[phaseOf(s).phase]}`}
                      >
                        {PHASE_LABEL[phaseOf(s).phase]}
                      </span>
                      <span className="font-bold">
                        {s.current_stage}/{stagesFor(s.service, s.cargo).length}
                      </span>{" "}
                      {stageTitle(s.service, s.current_stage, s.cargo)}
                      <Flags s={s} />
                    </td>
                    <td
                      className={`px-4 py-3 font-bold ${clockLevel(clock) === "late" ? "text-danger" : clockLevel(clock) === "soon" ? "text-[#8a5a00]" : ""}`}
                    >
                      {clock ? `Day ${clock.day}` : "–"}
                    </td>
                    <td className="px-4 py-3">{owed ? ngn(owed) : "–"}</td>
                    <td className="px-4 py-3">
                      {name(s.assigned_to) ?? (
                        <span className="text-ink-2">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-2">
                      {date(s.updated_at)}
                      {open(s) && daysBetween(s.updated_at, new Date()) > 5 && (
                        <p className="text-xs font-bold text-danger">
                          No update in {daysBetween(s.updated_at, new Date())}{" "}
                          days
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Flags({ s }: { s: Shipment }) {
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {s.status === "issue" && (
        <span className="rounded bg-amber px-1.5 py-0.5 text-[11px] font-extrabold">
          ISSUE
        </span>
      )}
      {s.delay_reason && (
        <span className="rounded bg-amber/60 px-1.5 py-0.5 text-[11px] font-extrabold">
          DELAY
        </span>
      )}
      {(s.review_status === "pending" || s.review_status === "rejected") && (
        <span className="rounded bg-danger/15 px-1.5 py-0.5 text-[11px] font-extrabold text-danger">
          REVIEW
        </span>
      )}
    </span>
  );
}
