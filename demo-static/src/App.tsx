import { Component, useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { logoutAction } from "@/app/actions/auth";
import { getUserSync } from "./shims/auth";
import { resetStore } from "./shims/db";
import Link from "./shims/next-link";
import { NotFoundSignal, RedirectSignal, navigate, useLocation } from "./shims/router";
import { ROUTES } from "./routes";

/* ---------- page host: runs the portal's async pages in the browser ---------- */

type Loader = () => Promise<ReactNode>;

function AsyncPage({ load }: { load: Loader }) {
  const [el, setEl] = useState<ReactNode>(null);
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const on = () => setVer((v) => v + 1);
    window.addEventListener("cnn-refresh", on);
    return () => window.removeEventListener("cnn-refresh", on);
  }, []);
  useEffect(() => {
    let live = true;
    load()
      .then((e) => live && setEl(e))
      .catch((err) => {
        if (!live || err instanceof RedirectSignal) return;
        if (err instanceof NotFoundSignal) setEl(<NotFound />);
        else {
          console.error(err);
          setEl(<Problem message={String(err?.message ?? err)} />);
        }
      });
    return () => {
      live = false;
    };
  }, [load, ver]);
  return <>{el}</>;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-3xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-ink-2">That page does not exist in this demo.</p>
      <Link href="/" className="btn-primary mt-6">
        Go home
      </Link>
    </div>
  );
}
function Problem({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="mt-2 text-ink-2">{message}</p>
    </div>
  );
}

/** Next's redirect() throws to stop the code that called it. Swallow that and carry on. */
class Boundary extends Component<{ children: ReactNode }, { err: unknown }> {
  state = { err: null as unknown };
  static getDerivedStateFromError(err: unknown) {
    return { err };
  }
  componentDidCatch(err: unknown) {
    if (err instanceof RedirectSignal) setTimeout(() => this.setState({ err: null }), 0);
    else console.error(err);
  }
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    if (err instanceof RedirectSignal) return null;
    return <Problem message={String((err as Error)?.message ?? err)} />;
  }
}

/* ---------- simulated SMS / email pop-ups ---------- */

type Note = { id: number; to: string; phone: string; email: string; subject: string; text: string };
function Notices() {
  const [list, setList] = useState<Note[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail;
      const n = { ...d, id: Date.now() + Math.random() };
      setList((l) => [...l.slice(-2), n]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== n.id)), 9000);
    };
    // Clear the pop-ups when someone else signs in, so one user never sees another's messages.
    let who = getUserSync()?.id;
    const onRoute = () => {
      const now = getUserSync()?.id;
      if (now !== who) setList([]);
      who = now;
    };
    window.addEventListener("cnn-notify", on);
    window.addEventListener("cnn-route", onRoute);
    return () => {
      window.removeEventListener("cnn-notify", on);
      window.removeEventListener("cnn-route", onRoute);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed right-3 bottom-3 left-3 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-96">
      {list.map((n) => (
        <div key={n.id} className="cnn-toast pointer-events-auto w-full rounded-2xl bg-navy p-4 text-sm text-white shadow-2xl">
          <p className="text-[11px] font-bold tracking-wider text-green-2">SMS + EMAIL SENT (SIMULATED)</p>
          <p className="mt-1 font-bold">
            To {n.to} · {n.phone}
          </p>
          <p className="mt-1 text-white/80">
            <b className="text-white">{n.subject}.</b> {n.text}
          </p>
          <button className="mt-2 text-xs font-bold text-white/60 underline" onClick={() => setList((l) => l.filter((x) => x.id !== n.id))}>
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------- layout (same as the portal's root layout) ---------- */

function Header({ path }: { path: string }) {
  const [, force] = useState(0);
  useEffect(() => {
    const on = () => force((v) => v + 1);
    window.addEventListener("cnn-refresh", on);
    return () => window.removeEventListener("cnn-refresh", on);
  }, []);
  void path;
  const user = getUserSync();
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-navy text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" aria-label="Clear Now Now home">
          <Logo dark size={30} textClass={user ? "hidden min-[480px]:flex" : "flex"} />
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm font-semibold whitespace-nowrap sm:gap-3">
          <Link href="/quote" className="hidden rounded-lg px-3 py-2 hover:bg-white/10 sm:block">
            Instant quote
          </Link>
          {user ? (
            <>
              {user.role === "admin" && (
                <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-white/10">
                  Admin
                </Link>
              )}
              <Link href="/dashboard" className="rounded-lg px-3 py-2 hover:bg-white/10">
                My cars
              </Link>
              <form action={logoutAction}>
                <button className="rounded-lg px-3 py-2 text-white/70 hover:bg-white/10 hover:text-white">Sign out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-white/10">
                Sign in
              </Link>
              <Link href="/quote" className="rounded-lg bg-green px-3 py-2 hover:bg-[#00924f] sm:hidden">
                Get a quote
              </Link>
              <Link href="/signup" className="hidden rounded-lg bg-green px-3 py-2 hover:bg-[#00924f] sm:block">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function DemoBar() {
  return (
    <div className="bg-amber px-4 py-1.5 text-center text-xs font-bold text-navy">
      Demo: data stays in this browser. Payments, SMS and email are simulated.{" "}
      <button
        className="underline"
        onClick={() => {
          if (!window.confirm("Reset the demo to its starting data? Anything added in this browser is removed.")) return;
          resetStore();
          localStorage.removeItem("cnn_demo_session");
          navigate("/", true);
          location.reload();
        }}
      >
        Reset demo
      </button>
    </div>
  );
}

export function App() {
  const full = useLocation();
  const [path, query = ""] = full.split("?");
  const route = ROUTES.find((r) => r.re.test(path));
  const params = route ? (path.match(route.re)!.groups ?? {}) : {};
  const search = Object.fromEntries(new URLSearchParams(query));
  const [load, setLoad] = useState<{ key: string; fn: Loader } | null>(null);

  useEffect(() => {
    if (!route) return;
    document.title = route.title ? `${route.title} · Clear Now Now` : "Clear Now Now · Ship, clear and deliver your car to Nigeria";
    setLoad({ key: full, fn: () => route.load(params, search) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  return (
    <>
      <DemoBar />
      <Header path={full} />
      <main className="flex-1">
        <Boundary key={path}>{!route ? <NotFound /> : load && load.key === full ? <AsyncPage key={path} load={load.fn} /> : null}</Boundary>
      </main>
      <footer className="border-t border-line bg-mist">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <Logo size={26} />
          <p className="max-w-xl">
            Clearing is done under a Customs licensed agent, named in your agreement. Duty, levies and VAT are set by Nigeria Customs on the PAAR.
          </p>
        </div>
      </footer>
      <Notices />
    </>
  );
}
