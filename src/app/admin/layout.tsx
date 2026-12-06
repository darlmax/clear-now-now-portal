import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <div className="border-b border-line bg-mist">
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 text-sm font-bold">
          <span className="py-2 pr-3 text-ink-2">Staff</span>
          <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-white">
            Shipments
          </Link>
          <Link href="/admin/rates" className="rounded-lg px-3 py-2 hover:bg-white">
            Quote rate tables
          </Link>
          <Link href="/admin/users" className="rounded-lg px-3 py-2 hover:bg-white">
            Users
          </Link>
          <Link href="/admin/system" className="rounded-lg px-3 py-2 hover:bg-white">
            System check
          </Link>
        </nav>
      </div>
      {children}
    </div>
  );
}
