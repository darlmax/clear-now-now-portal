import Link from "next/link";
import { DecideForm } from "@/components/AdminControls";
import { APPROVAL_LABEL, canDecide } from "@/lib/approvals";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn } from "@/lib/format";
import { fileHref } from "@/lib/storage";

export const metadata = { title: "Staff · Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = "pending" } = await searchParams;
  const me = await requirePerm("shipments.view", "/admin/approvals");
  const [all, ships] = await Promise.all([db.list("approvals", { order: ["created_at", "desc"], limit: 300 }), db.list("shipments")]);
  const list = show === "pending" ? all.filter((a) => a.status === "pending") : all;
  const ref = (id: string | null) => ships.find((s) => s.id === id)?.ref;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Approvals</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Money and rate changes need two people: one asks, a different authorised person approves. Nothing changes until it is approved. Every decision is kept in the audit log.
      </p>
      <div className="mt-4 flex gap-2">
        {[
          ["pending", "Waiting"],
          ["all", "All recent"],
        ].map(([k, l]) => (
          <Link key={k} href={`/admin/approvals?show=${k}`} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${show === k ? "bg-navy text-white" : "bg-mist text-navy"}`}>
            {l}
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="card mt-5 p-6 text-center text-ink-2">Nothing waiting.</p>}
      <ul className="mt-5 flex flex-col gap-3">
        {list.map((a) => (
          <li key={a.id} className="card grid gap-3 p-4 md:grid-cols-[1fr_280px]">
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-wider text-sea uppercase">{APPROVAL_LABEL[a.kind]}</p>
              <p className="mt-0.5 font-bold">{a.summary}</p>
              {a.amount_ngn != null && <p className="text-lg font-extrabold">{ngn(a.amount_ngn)}</p>}
              <p className="mt-1 text-sm">
                <span className="text-ink-2">Reason:</span> {a.reason}
              </p>
              <p className="mt-1 text-xs text-ink-2">
                Asked by {a.requested_name}, {dateTime(a.created_at)}
                {a.shipment_id && (
                  <>
                    {" "}
                    ·{" "}
                    <Link href={`/admin/shipments/${a.shipment_id}`} className="font-bold text-sea underline">
                      {ref(a.shipment_id)}
                    </Link>
                  </>
                )}
                {a.evidence_path && (
                  <>
                    {" "}
                    ·{" "}
                    <a href={fileHref(a.evidence_path, 10) ?? undefined} target="_blank" className="font-bold text-sea underline">
                      Evidence
                    </a>
                  </>
                )}
              </p>
              {a.kind === "rate_change" && <PayloadPreview payload={a.payload} />}
            </div>
            <div>
              {a.status === "pending" ? (
                <DecideForm id={a.id} blockedReason={canDecide(me, a)} />
              ) : (
                <p className={`text-sm font-bold ${a.status === "approved" ? "text-green" : "text-danger"}`}>
                  {a.status === "approved" ? "Approved" : "Rejected"} by {a.decided_name}
                  <span className="block text-xs font-normal text-ink-2">
                    {dateTime(a.decided_at)}
                    {a.decision_note ? `: ${a.decision_note}` : ""}
                  </span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PayloadPreview({ payload }: { payload: Record<string, unknown> }) {
  const changes = (payload.changes ?? payload.rows) as unknown;
  if (!changes) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer font-bold text-sea">See the changes</summary>
      <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-mist p-2 whitespace-pre-wrap">{JSON.stringify(changes, null, 1)}</pre>
    </details>
  );
}
