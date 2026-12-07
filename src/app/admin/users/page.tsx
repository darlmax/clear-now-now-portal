import { setRoleAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { date } from "@/lib/format";

export const metadata = { title: "Admin · Users" };

export default async function UsersPage() {
  const me = await requireAdmin();
  const [users, ships] = await Promise.all([db.list("profiles", { order: ["created_at", "desc"] }), db.list("shipments")]);
  const count = (id: string) => ships.filter((s) => s.user_id === id).length;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Users</h1>
      <p className="mt-1 max-w-3xl text-ink-2">
        Everyone who has signed up. To add a staff member, ask them to create an account on the portal, then make them staff here. Staff see every file and can move cars on.
      </p>
      <div className="card mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-mist text-left text-xs text-ink-2">
            <tr>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Phone</th>
              <th className="px-4 py-2.5">Files</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2.5 font-semibold">{u.full_name}</td>
                <td className="px-4 py-2.5">{u.email}</td>
                <td className="px-4 py-2.5">{u.phone}</td>
                <td className="px-4 py-2.5">{count(u.id)}</td>
                <td className="px-4 py-2.5">{date(u.created_at)}</td>
                <td className="px-4 py-2.5">
                  {u.id === me.id ? (
                    <span className="font-bold">Staff (you)</span>
                  ) : (
                    <form action={setRoleAction} className="flex items-center gap-2">
                      <input type="hidden" name="user_id" value={u.id} />
                      <input type="hidden" name="role" value={u.role === "admin" ? "customer" : "admin"} />
                      <span className={u.role === "admin" ? "font-bold" : ""}>{u.role === "admin" ? "Staff" : "Client"}</span>
                      <button className="btn-ghost !px-2.5 !py-1 text-xs">{u.role === "admin" ? "Make client" : "Make staff"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
