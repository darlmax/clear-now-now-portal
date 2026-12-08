import Link from "next/link";
import { updateComplaintAction } from "@/app/actions/complaints";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, nowMs } from "@/lib/format";
import { isStaff } from "@/lib/roles";

export const metadata = { title: "Staff · Complaints" };

const TONE: Record<string, string> = { open: "bg-amber", in_progress: "bg-sea/15 text-sea", resolved: "bg-green/15 text-green", closed: "bg-mist" };

export default async function ComplaintsAdmin({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = "open" } = await searchParams;
  await requirePerm("messages.client", "/admin/complaints");
  const [all, profiles, ships] = await Promise.all([db.list("complaints", { order: ["created_at", "desc"], limit: 300 }), db.list("profiles"), db.list("shipments")]);
  const staff = profiles.filter((p) => isStaff(p.role) && p.active);
  const list = show === "all" ? all : all.filter((c) => c.status === "open" || c.status === "in_progress");
  const now = nowMs();
  const late = all.filter((c) => (c.status === "open" || c.status === "in_progress") && new Date(c.due_at).getTime() < now).length;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Complaints and disputes</h1>
      <p className="mt-1 max-w-3xl text-ink-2">Every complaint gets a reference, an owner and a target: first reply within one working day, resolution within five. Replies are emailed to the client and kept here.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {[
          ["open", `Open (${all.filter((c) => c.status === "open" || c.status === "in_progress").length})`],
          ["all", "All"],
        ].map(([k, l]) => (
          <Link key={k} href={`/admin/complaints?show=${k}`} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${show === k ? "bg-navy text-white" : "bg-mist text-navy"}`}>
            {l}
          </Link>
        ))}
        {late > 0 && <span className="rounded-full bg-danger/10 px-3.5 py-1.5 text-sm font-bold text-danger">{late} past target</span>}
      </div>
      {list.length === 0 && <p className="card mt-5 p-6 text-center text-ink-2">No complaints here.</p>}
      <ul className="mt-5 flex flex-col gap-3">
        {list.map((c) => {
          const overdue = (c.status === "open" || c.status === "in_progress") && new Date(c.due_at).getTime() < now;
          const sh = ships.find((s) => s.id === c.shipment_id);
          return (
            <li key={c.id} className={`card p-4 ${overdue ? "border-danger ring-2 ring-danger/20" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold">
                    {c.ref} · {c.subject}
                  </p>
                  <p className="text-sm text-ink-2">
                    {c.category} · {c.name} · {c.email}
                    {c.phone ? ` · ${c.phone}` : ""}
                    {sh && (
                      <>
                        {" · "}
                        <Link href={`/admin/shipments/${sh.id}`} className="font-bold text-sea underline">
                          {sh.ref}
                        </Link>
                      </>
                    )}
                  </p>
                  <p className="text-xs text-ink-2">
                    Opened {dateTime(c.created_at)} · target {dateTime(c.due_at)}
                    {c.owner_id ? ` · owner ${profiles.find((p) => p.id === c.owner_id)?.full_name ?? ""}` : " · no owner yet"}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${TONE[c.status]}`}>
                  {c.priority === "high" ? "High · " : ""}
                  {c.status.replace("_", " ")}
                </span>
              </div>
              <ol className="mt-3 flex flex-col gap-2">
                {c.thread.map((m, i) => (
                  <li key={i} className={`rounded-xl px-3 py-2 text-sm ${m.staff ? "bg-sea/5" : "bg-mist"}`}>
                    <span className="text-xs font-bold text-ink-2">
                      {m.by} · {dateTime(m.at)}
                    </span>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </li>
                ))}
              </ol>
              <ActionForm action={updateComplaintAction} submit="Save" btn="btn-navy !py-2" className="mt-3">
                <input type="hidden" name="id" value={c.id} />
                <div className="grid gap-2 sm:grid-cols-2">
                  <select name="status" defaultValue={c.status} className="input">
                    <option value="open">Open</option>
                    <option value="in_progress">In progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                  <select name="owner_id" defaultValue={c.owner_id ?? ""} className="input">
                    <option value="">Choose the owner</option>
                    {staff.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea name="reply" rows={2} className="input" placeholder="Reply to the client (emailed)" />
              </ActionForm>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
