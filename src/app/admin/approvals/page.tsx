import Link from "next/link";
import { DecideForm } from "@/components/AdminControls";
import { APPROVAL_LABEL, canDecide, govContext } from "@/lib/approvals";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn } from "@/lib/format";
import { govOf, needLabel } from "@/lib/governance";
import { fileHref } from "@/lib/storage";

export const metadata = { title: "Staff · Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = "pending" } = await searchParams;
  const me = await requirePerm("shipments.view", "/admin/approvals");
  const [all, ships, ctx] = await Promise.all([db.list("approvals", { order: ["created_at", "desc"], limit: 300 }), db.list("shipments"), govContext()]);
  const list =
    show === "pending" ? all.filter((a) => a.status === "pending") : show === "mine" ? all.filter((a) => a.status === "pending" && !canDecide(me, a, ctx)) : show === "emergency" ? all.filter((a) => govOf(a)?.emergency) : all;
  const ref = (id: string | null) => ships.find((s) => s.id === id)?.ref;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Approvals</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Money and rate changes need two people: one asks, a different authorised person approves. Under the founders&apos; rules, larger payments, refunds, supplier payments, payouts and
        changes to access or profit shares need both founders. Nothing changes until it is approved, and every signature is kept in the audit log.
      </p>
      <div className="mt-4 flex gap-2">
        {[
          ["pending", "Waiting"],
          ["mine", "Waiting for me"],
          ["emergency", "Emergencies"],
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
              {(() => {
                const st = govOf(a);
                if (!st) return null;
                return (
                  <div className="mt-2 rounded-xl bg-mist px-3 py-2 text-xs">
                    <b>Needs: {needLabel(st, ctx.founderCount)}</b>
                    {st.signs.length > 0 && <span> · Signed: {st.signs.map((g) => `${g.name}${g.as === "officer" ? " (finance officer)" : ""}, ${dateTime(g.at)}`).join("; ")}</span>}
                    {st.emergencyOk && a.status === "pending" && st.need === "both" && <span className="block">If one founder can&apos;t be reached, the finance officer may co-sign with the other (evidence needed).</span>}
                    {st.flags?.map((f) => (
                      <span key={f} className="block font-bold text-danger">
                        {f}
                      </span>
                    ))}
                    {st.emergency && (
                      <span className="block font-bold text-danger">
                        Approved under the emergency rule. {st.emergency.reconciled_at ? `Reconciled by ${st.emergency.reconciled_by}.` : `Must be reconciled by ${dateTime(st.emergency.reconcile_by)}.`}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
            <div>
              {a.status === "pending" ? (
                <DecideForm id={a.id} blockedReason={canDecide(me, a, ctx)} />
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
