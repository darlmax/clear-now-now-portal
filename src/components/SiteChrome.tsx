"use client";
import { usePathname } from "next/navigation";

/** The public header and footer. The staff area has its own sidebar and top bar instead. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  return <>{children}</>;
}
