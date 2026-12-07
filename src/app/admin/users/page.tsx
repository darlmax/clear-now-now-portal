import Link from "next/link";
import { addStaffAction, resetMfaAction, setActiveAction, setRoleAction } from "@/app/actions/users";
import { ActionForm } from "@/components/AdminControls";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { date } from "@/lib/format";
import { can, isStaff, PERMS, permsOf, ROLE_LABEL, ROLE_NOTE, staffRoles } from "@/lib/roles";

export const metadata = { title: "Staff · Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const { q = "", show = "staff" } = await searchParams;
  const me = await requirePerm("users.manage", "/admin/users");
  const [users, creds, ships] = await Promise.all([db.list("profiles", { order: ["created_at", "desc"] }), db.list("credentials"), db.list("shipments")]);
  const cred = (id: string) => creds.find((c) => c.id === id);
  const count = (id: string) => ships.filter((s) => s.user_id === id).length;
  const needle = q.toLowerCase();
  const list = users.filter((u) => (show === "staff" ? isStaff(u.role) : !isStaff(u.role))).filter((u) => !needle || [u.full_name, u.email, u.phone].some((x) => x?.toLowerCase().includes(needle)));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Staff and users</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Each staff member gets their own login and a role. Staff must use an authenticator app code to sign in. When someone leaves, switch their access off: their history stays.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ["staff", "Staff"],
              ["clients", "Clients"],
            ].map(([k, l]) => (
              <a key={k} href={`/admin/users?show=${k}`} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${show === k ? "bg-navy text-white" : "bg-mist text-navy"}`}>
                {l}
              </a>
            ))}
            <form className="ml-auto flex gap-2">
              <input type="hidden" name="show" value={show} />
              <input name="q" defaultValue={q} className="input !py-1.5" placeholder="Search name, email, phone" />
            </form>
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {list.length === 0 && <li className="card p-6 text-center text-ink-2">Nobody here.</li>}
            {list.map((u) => {
              const c = cred(u.id);
              const self = u.id === me.id;
              return (
                <li key={u.id} className={`card p-4 ${u.active === false ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold">
                        {u.full_name} {self && <span className="text-xs text-ink-2">(you)</span>}
                      </p>
                      <p className="text-sm break-all">{u.email}</p>
                      <p className="text-xs text-ink-2">
                        {u.phone} · joined {date(u.created_at)}
                        {!isStaff(u.role) && ` · ${count(u.id)} file(s) · ${u.account_type === "individual" ? "Individual" : u.account_type === "dealer" ? "Dealer" : "Commercial importer"}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                      <span className="rounded-full bg-mist px-2.5 py-1">{ROLE_LABEL[u.role]}</span>
                      {isStaff(u.role) && <span className={`rounded-full px-2.5 py-1 ${c?.mfa_enabled ? "bg-green/15 text-green" : "bg-amber/30"}`}>{c?.mfa_enabled ? "MFA on" : "MFA not set up"}</span>}
                      {u.active === false && <span className="rounded-full bg-danger/15 px-2.5 py-1 text-danger">Access off</span>}
                    </div>
                  </div>
                  {!self && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-bold text-sea">Manage</summary>
                      <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        <ActionForm action={setRoleAction} submit="Change role">
                          <input type="hidden" name="user_id" value={u.id} />
                          <select name="role" defaultValue={u.role === "admin" ? "owner" : u.role} className="input">
                            <option value="customer">Client (no staff access)</option>
                            {staffRoles().map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </option>
                            ))}
                          </select>
                          <input name="reason" className="input" placeholder="Reason" />
                        </ActionForm>
                        <div className="flex flex-col gap-3">
                          <ActionForm action={setActiveAction} submit={u.active === false ? "Switch access back on" : "Switch access off"} btn={u.active === false ? "btn-navy !py-2" : "btn-ghost !py-2 text-danger"} confirm={u.active === false ? undefined : `Switch off ${u.full_name}'s access and sign them out everywhere?`}>
                            <input type="hidden" name="user_id" value={u.id} />
                            <input type="hidden" name="active" value={u.active === false ? "1" : "0"} />
                            <input name="reason" className="input" placeholder="Reason, e.g. left the company" />
                          </ActionForm>
                          {isStaff(u.role) && c?.mfa_enabled && (
                            <ActionForm action={resetMfaAction} submit="Reset authenticator (lost phone)" btn="btn-ghost !py-2" confirm="They will have to set up a new authenticator at next sign-in. Continue?">
                              <input type="hidden" name="user_id" value={u.id} />
                              <input name="reason" className="input" placeholder="Reason" />
                            </ActionForm>
                          )}
                        </div>
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-extrabold">Add a staff member</h2>
            <ActionForm action={addStaffAction} submit="Add and email them" btn="btn-primary">
              <input name="full_name" className="input" placeholder="Full name" required />
              <input name="email" type="email" className="input" placeholder="Work email" required />
              <input name="phone" className="input" placeholder="Phone" />
              <select name="role" className="input" defaultValue="operations">
                {staffRoles().map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </ActionForm>
          </section>
          <section className="card p-5 text-sm">
            <h2 className="mb-3 text-lg font-extrabold">What each role can do</h2>
            {can(me.role, "roles.manage") && (
              <Link href="/admin/roles" className="mb-2 block font-bold text-sea underline">
                Change roles and permissions
              </Link>
            )}
            {staffRoles().map((r) => (
              <details key={r} className="border-t border-line py-2 first:border-0">
                <summary className="cursor-pointer font-bold">{ROLE_LABEL[r]}</summary>
                <p className="mt-1 text-ink-2">{ROLE_NOTE[r]}</p>
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {permsOf(r).map((p) => (
                    <li key={p}>{PERMS[p]}</li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
