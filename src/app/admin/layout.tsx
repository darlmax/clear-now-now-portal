import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, ROLE_LABEL, type Perm } from "@/lib/roles";

const NAV: [string, string, Perm][] = [
  ["/admin", "Files", "shipments.view"],
  ["/admin/approvals", "Approvals", "shipments.view"],
  ["/admin/analytics", "Analytics", "analytics.view"],
  ["/admin/finance", "Finance", "finance.view"],
  ["/admin/rates", "Rates & FX", "rates.view"],
  ["/admin/cargo", "Cargo enquiries", "cargo.manage"],
  ["/admin/users", "Staff & users", "users.manage"],
  ["/admin/roles", "Roles", "roles.manage"],
  ["/admin/audit", "Audit log", "audit.view"],
  ["/admin/settings", "Settings", "system.view"],
  ["/admin/wording", "Wording", "system.view"],
  ["/admin/launch", "Launch gate", "system.view"],
  ["/admin/system", "System check", "system.view"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const pending = (await db.list("approvals", { where: { status: "pending" } })).filter((a) => a.requested_by !== me.id).length;
  return (
    <div>
      <div className="border-b border-line bg-mist">
        <nav className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 text-sm font-bold">
          <span className="shrink-0 py-2 pr-3 text-ink-2">
            Staff · {ROLE_LABEL[me.role]}
          </span>
          {NAV.filter(([, , p]) => can(me.role, p)).map(([href, label]) => (
            <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-2 hover:bg-white">
              {label}
              {href === "/admin/approvals" && pending > 0 && <span className="ml-1.5 rounded-full bg-amber px-1.5 text-xs">{pending}</span>}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
