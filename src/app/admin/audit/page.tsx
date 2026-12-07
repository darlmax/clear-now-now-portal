import { can } from "@/lib/roles";
import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";

export const metadata = { title: "Staff · Audit log" };

const short = (v: unknown) => {
  if (v == null) return "";
  const s = JSON.stringify(v);
  return s.length > 160 ? s.slice(0, 160) + "…" : s;
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; who?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const me = await requirePerm("audit.view", "/admin/audit");
  const [rows, staff] = await Promise.all([db.list("audit_log", { order: ["created_at", "desc"], limit: 2000 }), db.list("profiles")]);
  const q = (sp.q ?? "").toLowerCase();
  const list = rows
    .filter((r) => !sp.who || r.actor_id === sp.who)
    .filter((r) => !sp.from || r.created_at >= sp.from)
    .filter((r) => !sp.to || r.created_at.slice(0, 10) <= sp.to)
    .filter((r) => !q || [r.action, r.entity, r.entity_id, r.reason, r.actor_name, JSON.stringify(r.after)].some((x) => x?.toLowerCase().includes(q)))
    .slice(0, 400);
  const actors = staff.filter((p) => p.role !== "customer");
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Audit log</h1>
          <p className="mt-1 max-w-3xl text-ink-2">Every important action: who, when, the old and new values and the reason. Entries can&apos;t be edited or deleted.</p>
        </div>
        {can(me.role, "audit.export") && (
          <a href={`/admin/audit/export${qs ? `?${qs}` : ""}`} className="btn-ghost !py-2">
            Export CSV
          </a>
        )}
      </div>
      <form className="card mt-5 grid gap-2 p-4 sm:grid-cols-[1fr_auto_auto_auto_auto]">
        <input name="q" defaultValue={sp.q} className="input" placeholder="Search action, file, reason" />
        <select name="who" defaultValue={sp.who ?? ""} className="input">
          <option value="">Anyone</option>
          {actors.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
        <input name="from" type="date" defaultValue={sp.from} className="input" aria-label="From" />
        <input name="to" type="date" defaultValue={sp.to} className="input" aria-label="To" />
        <button className="btn-navy !py-2.5">Filter</button>
      </form>
      <ul className="mt-4 flex flex-col divide-y divide-line rounded-2xl border border-line bg-white">
        {list.length === 0 && <li className="p-6 text-center text-ink-2">No entries.</li>}
        {list.map((r) => (
          <li key={r.id} className="grid gap-1 px-4 py-3 text-sm md:grid-cols-[170px_190px_1fr]">
            <span className="text-xs text-ink-2">{dateTime(r.created_at)}</span>
            <span>
              <b>{r.actor_name}</b> <span className="text-xs text-ink-2">{ROLE_LABEL[r.actor_role] ?? r.actor_role}</span>
            </span>
            <span className="min-w-0">
              <code className="rounded bg-mist px-1.5 py-0.5 text-xs font-bold">{r.action}</code>{" "}
              {r.shipment_id ? (
                <Link href={`/admin/shipments/${r.shipment_id}`} className="text-xs font-bold text-sea underline">
                  file
                </Link>
              ) : (
                <span className="text-xs text-ink-2">
                  {r.entity} {r.entity_id.slice(0, 12)}
                </span>
              )}
              {r.reason && <span className="block">Reason: {r.reason}</span>}
              {(r.before != null || r.after != null) && (
                <span className="block font-mono text-[11px] break-all text-ink-2">
                  {r.before != null && <>was {short(r.before)} </>}
                  {r.after != null && <>→ {short(r.after)}</>}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
