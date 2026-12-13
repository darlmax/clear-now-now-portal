"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Mark } from "./Logo";

export type NavSub = { href: string; label: string; exact?: boolean };
export type NavItem = { href: string; label: string; icon: IconName; badge?: number; children?: NavSub[] };
export type NavGroup = { title: string; items: NavItem[] };

const P: Record<string, string> = {
  overview: "M4 13h6V4H4zm0 7h6v-5H4zm10 0h6v-9h-6zm0-16v5h6V4z",
  files: "M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z",
  approvals: "M9 12l2 2 4-4M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  analytics: "M4 20V10m6 10V4m6 16v-7m4 7H3",
  finance: "M3 7h18v12H3zM3 11h18M7 15h3",
  pnl: "M4 19h16M6 15l4-4 3 3 5-6m0 0h-4m4 0v4",
  rates: "M4 8h12l-3-3m3 11H4l3 3M20 8v8",
  cargo: "M3 8l9-5 9 5v8l-9 5-9-5zm0 0l9 5 9-5m-9 5v8",
  users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  roles: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zm7 4v2",
  audit: "M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6m7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 2h-5l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2",
  wording: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  launch: "M5 19c1-4 3-7 7-9l2 2c-2 4-5 6-9 7zM14 10l5-5m-2 6 3 1-3 3m-5-9-1 3 3-3",
  system: "M3 12h4l3-8 4 16 3-8h4",
  site: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3",
  menu: "M4 6h16M4 12h16M4 18h16",
  complaints: "M4 5h16v11H8l-4 4zm8 3v3m0 3h.01",
  quotes: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  founders: "M12 3l8 4v5c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V7zm-3 9h6m-3-3v6",
  close: "M6 6l12 12M18 6L6 18",
  collapse: "M15 6l-6 6 6 6",
};
export type IconName = keyof typeof P;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name]} />
    </svg>
  );
}

const KEY = "cnn-admin-collapsed";
const subscribe = (cb: () => void) => {
  window.addEventListener("cnn-admin-collapse", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("cnn-admin-collapse", cb);
    window.removeEventListener("storage", cb);
  };
};
const read = () => localStorage.getItem(KEY) === "1";
const toggle = () => {
  localStorage.setItem(KEY, read() ? "0" : "1");
  window.dispatchEvent(new Event("cnn-admin-collapse"));
};

function active(path: string, href: string) {
  return href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/") || (href === "/admin/files" && path.startsWith("/admin/shipments"));
}

function Nav({ groups, collapsed, onPick }: { groups: NavGroup[]; collapsed: boolean; onPick?: () => void }) {
  const path = usePathname() ?? "";
  return (
    <nav className="flex flex-col gap-5 text-sm" aria-label="Staff menu">
      {groups.map((g) => (
        <div key={g.title}>
          {collapsed ? (
            <div className="mx-3 mb-2 border-t border-white/10" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-extrabold tracking-wider text-white/45 uppercase">{g.title}</p>
          )}
          <ul className="flex flex-col gap-0.5">
            {g.items.map((it) => {
              const on = active(path, it.href) || !!it.children?.some((c) => active(path, c.href));
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onPick}
                    title={collapsed ? it.label : undefined}
                    aria-current={on ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition ${on ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/8 hover:text-white"} ${collapsed ? "justify-center" : ""}`}
                  >
                    {on && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-green-2" />}
                    <Icon name={it.icon} className={`size-5 shrink-0 ${on ? "text-green-2" : ""}`} />
                    {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                    {!!it.badge && (
                      <span className={`rounded-full bg-amber px-1.5 text-[11px] font-extrabold text-navy ${collapsed ? "absolute top-1 right-1" : ""}`}>{it.badge}</span>
                    )}
                  </Link>
                  {!collapsed && it.children && (
                    <ul className="mt-0.5 mb-1 ml-[1.35rem] flex flex-col gap-0.5 border-l border-white/15 pl-3">
                      {it.children.map((c) => {
                        const sub = c.exact ? path === c.href : active(path, c.href);
                        return (
                          <li key={c.href}>
                            <Link
                              href={c.href}
                              onClick={onPick}
                              aria-current={sub ? "page" : undefined}
                              className={`block rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${sub ? "bg-white/12 text-white" : "text-white/60 hover:bg-white/8 hover:text-white"}`}
                            >
                              {c.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Staff area frame: grouped left sidebar (collapsible on desktop, a drawer on phones) and a top bar. */
export function AdminShell({ groups, name, role, topRight, children }: { groups: NavGroup[]; name: string; role: string; topRight: React.ReactNode; children: React.ReactNode }) {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  const title =
    groups
      .flatMap((g) => g.items.flatMap((i) => [i, ...(i.children ?? []).map((c) => ({ ...c, label: c.label === "Overview" ? i.label : c.label }))]))
      .filter((i) => active(path ?? "", i.href))
      .sort((a, b) => b.href.length - a.href.length)[0]?.label ?? "Staff";
  const brand = (small: boolean) => (
    <Link href="/admin" className="flex items-center gap-2.5 px-2" aria-label="Staff dashboard">
      <Mark size={30} color="#FFFFFF" tick="#2BD38A" />
      {!small && (
        <span className="flex flex-col leading-none">
          <span className="wordmark text-[16px] whitespace-nowrap text-white">
            CLEAR <span className="text-green-2">NOW NOW</span>
          </span>
          <span className="mt-1 text-[10px] font-bold tracking-[0.18em] text-white/50 uppercase">Staff area</span>
        </span>
      )}
    </Link>
  );
  return (
    <div className="flex min-h-[100dvh] bg-[#f3f6fa]">
      <aside
        className={`sticky top-0 hidden h-[100dvh] shrink-0 flex-col bg-navy py-5 text-white transition-[width] duration-200 lg:flex print:hidden ${collapsed ? "w-[76px] px-2" : "w-64 px-3"}`}
      >
        {brand(collapsed)}
        <div className="mt-7 flex-1 overflow-y-auto pr-1">
          <Nav groups={groups} collapsed={collapsed} />
        </div>
        <div className="mt-4 flex flex-col gap-1 border-t border-white/10 pt-4">
          <Link
            href="/"
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/60 hover:bg-white/8 hover:text-white ${collapsed ? "justify-center" : ""}`}
            title="View website"
          >
            <Icon name="site" />
            {!collapsed && "View website"}
          </Link>
          <button
            type="button"
            onClick={toggle}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/60 hover:bg-white/8 hover:text-white ${collapsed ? "justify-center" : ""}`}
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
          >
            <Icon name="collapse" className={`size-5 transition ${collapsed ? "rotate-180" : ""}`} />
            {!collapsed && "Collapse menu"}
          </button>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-navy/60" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-navy px-3 py-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              {brand(false)}
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Close menu">
                <Icon name="close" />
              </button>
            </div>
            <div className="mt-6 flex-1 overflow-y-auto">
              <Nav groups={groups} collapsed={false} onPick={() => setOpen(false)} />
            </div>
            <div className="mt-4 border-t border-white/10 pt-3">
              <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/60 hover:bg-white/8 hover:text-white">
                <Icon name="site" /> View website
              </Link>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur sm:px-6 print:hidden">
          <button type="button" onClick={() => setOpen(true)} className="-ml-1 rounded-lg p-2 text-navy hover:bg-mist lg:hidden" aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <p className="truncate text-lg font-extrabold text-navy">{title}</p>
          <form action="/admin/files" className="ml-auto hidden md:block">
            <input name="q" className="input !w-64 !rounded-full !py-2 text-sm" placeholder="Search files: ref, VIN, BL, name" aria-label="Search files" />
          </form>
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block text-sm font-bold text-navy">{name}</span>
              <span className="block text-xs text-ink-2">{role}</span>
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-navy text-sm font-extrabold text-white" aria-hidden>
              {name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </span>
            {topRight}
          </div>
        </header>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
