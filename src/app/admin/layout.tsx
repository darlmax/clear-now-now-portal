import { AdminShell, type IconName, type NavGroup, type NavItem } from "@/components/AdminShell";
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
      ["/admin/quotes", "Saved quotes", "shipments.view", "quotes"],
      ["/admin/approvals", "Approvals", "shipments.view", "approvals"],
      ["/admin/cargo", "Cargo enquiries", "cargo.manage", "cargo"],
      ["/admin/complaints", "Complaints", "messages.client", "complaints"],
    ],
  ],
  [
    "Money",
    [
      ["/admin/analytics", "Analytics", "analytics.view", "analytics"],
      ["/admin/finance", "Finance", null, "finance"],
      ["/admin/rates", "Rates & FX", "rates.view", "rates"],
    ],
  ],
  [
    "Team",
    [
      ["/admin/governance", "Founders' controls", "audit.view", "founders"],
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
  const c = (p: Perm) => can(me.role, p);
  // Finance opens into its own pages; each shows only if the role may see it.
  const financeSubs = [
    c("finance.view") && { href: "/admin/finance", label: "Overview", exact: true },
    c("pnl.view") && { href: "/admin/finance/pnl", label: "Profit & Loss" },
    c("pnl.view") && { href: "/admin/finance/profit-sharing", label: "Profit Sharing" },
    (c("pnl.view") || c("expenses.record")) && { href: "/admin/finance/expenses", label: "Expenses" },
    c("pnl.view") && { href: "/admin/finance/reports", label: "Reports" },
    c("finance.view") && { href: "/admin/finance/money", label: "Money position" },
    c("finance.view") && { href: "/admin/finance/bank", label: "Bank & month close" },
  ].filter(Boolean) as NonNullable<NavItem["children"]>;
  const groups: NavGroup[] = GROUPS.map(([title, items]) => ({
    title,
    items: items
      .filter(([href, , p]) => (href === "/admin/finance" ? financeSubs.length > 0 : !p || can(me.role, p)))
      .map(([href, label, , icon]) =>
        href === "/admin/finance"
          ? { href: financeSubs[0].href, label, icon, children: financeSubs.length > 1 ? financeSubs : undefined }
          : { href, label, icon, badge: href === "/admin/approvals" ? pending : undefined },
      ),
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
