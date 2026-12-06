import { useEffect, useState } from "react";

/* A tiny hash router, so the demo works from any folder on plain shared hosting
   with no server rewrites: dataplex.com.ng/demo/#/quote */

export class RedirectSignal extends Error {
  constructor(public to: string) {
    super(`redirect ${to}`);
  }
}
export class NotFoundSignal extends Error {}

export function currentPath() {
  const h = location.hash.replace(/^#/, "") || "/";
  return h.startsWith("/") ? h : "/" + h;
}

export function navigate(to: string, replace = false) {
  if (/^https?:/.test(to)) {
    location.href = to;
    return;
  }
  const url = "#" + to;
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
  window.dispatchEvent(new Event("cnn-route"));
  window.scrollTo(0, 0);
}

/** Next's redirect(): move to the page and stop the current code. */
export function redirect(to: string): never {
  navigate(to, true);
  throw new RedirectSignal(to);
}
export function notFound(): never {
  throw new NotFoundSignal("Not found");
}

export function refresh() {
  window.dispatchEvent(new Event("cnn-refresh"));
}
export function revalidatePath(_path?: string) {
  refresh();
}

export function useRouter() {
  return { push: (to: string) => navigate(to), replace: (to: string) => navigate(to, true), refresh, back: () => history.back() };
}

export function useLocation() {
  const [path, setPath] = useState(currentPath());
  useEffect(() => {
    const on = () => setPath(currentPath());
    window.addEventListener("hashchange", on);
    window.addEventListener("popstate", on);
    window.addEventListener("cnn-route", on);
    return () => {
      window.removeEventListener("hashchange", on);
      window.removeEventListener("popstate", on);
      window.removeEventListener("cnn-route", on);
    };
  }, []);
  return path;
}

export function usePathname() {
  return useLocation().split("?")[0];
}
export function useSearchParams() {
  return new URLSearchParams(useLocation().split("?")[1] ?? "");
}
