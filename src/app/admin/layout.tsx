import { AdminShell, type IconName, type NavGroup } from "@/components/AdminShell";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, ROLE_LABEL, type Perm } from "@/lib/roles";
import { logoutAction } from "../actions/auth";

type Item = [href: string, label: string, perm: Perm | null, icon: IconName];
const GROUPS: [string, Item[]][] = [
  [
    "Operations",
    [
      ["/admin", "Dashboard", null, "overview"],
      ["/admin/files", "Client files", "shipments.view", "files"],
      ["/admin/approvals", "Approvals", "shipments.view", "approvals"],
      ["/admin/cargo", "Cargo enquiries", "cargo.manage", "cargo"],
    ],
  ],
  [
    "Money",
    [
      ["/admin/analytics", "Analytics", "analytics.view", "analytics"],
      ["/admin/finance", "Finance", "finance.view", "finance"],
      ["/admin/pnl", "Profit & loss", "pnl.view", "pnl"],
      ["/admin/rates", "Rates & FX", "rates.view", "rates"],
    ],
  ],
  [
    "Team",
    [
      ["/admin/users", "Staff & users", "users.manage", "users"],
      ["/admin/roles", "Roles & access", "roles.manage", "roles"],
      ["/admin/audit", "Audit log", "audit.view", "audit"],
    ],
  ],
  [
    "Website & system",
    [
      ["/admin/wording", "Wording & photos", "system.view", "wording"],
      ["/admin/settings", "Settings", "system.view", "settings"],
      ["/admin/launch", "Launch gate", "system.view", "launch"],
      ["/admin/system", "System check", "system.view", "system"],
    ],
  ],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const pending = (await db.list("approvals", { where: { status: "pending" } })).filter((a) => a.requested_by !== me.id).length;
  const groups: NavGroup[] = GROUPS.map(([title, items]) => ({
    title,
    items: items
      .filter(([, , p]) => !p || can(me.role, p))
      .map(([href, label, , icon]) => ({ href, label, icon, badge: href === "/admin/approvals" ? pending : undefined })),
  })).filter((g) => g.items.length);
  return (
    <AdminShell
      groups={groups}
      name={me.full_name}
      role={ROLE_LABEL[me.role]}
      topRight={
        <form action={logoutAction}>
          <button className="rounded-lg px-2.5 py-2 text-sm font-bold text-ink-2 hover:bg-mist hover:text-navy">Sign out</button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
