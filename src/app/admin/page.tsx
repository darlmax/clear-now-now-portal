import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/AdminShell";
import { AnalyticsBody } from "@/components/AnalyticsBody";
import { Donut, expenseSlices, serviceSlices } from "@/components/ServiceMix";
import { groupCategories } from "@/lib/expense-categories";
import { analytics } from "@/lib/analytics";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, ngn, ngnShort } from "@/lib/format";
import { can } from "@/lib/roles";
import { periods, profitAndLoss } from "@/lib/pnl";
import { getConfig } from "@/lib/settings";
import {
  ALL_SERVICES,
  SERVICE_LABEL,
  stageByKey,
  stageTitle,
} from "@/lib/stages";
import type { Shipment } from "@/lib/types";
import { RouteMap } from "@/components/RouteMap";
import { BASE_PATH } from "@/lib/links";
import { PHASE_LABEL, phaseOf, routePosition } from "@/lib/phase";
import { clockLevel, portClock } from "@/lib/workflow";

export const metadata = { title: "Staff · Dashboard" };

/** Where a role without the dashboard lands: its first page in the menu. */
const FALLBACK: [string, Parameters<typeof can>[1]][] = [
  ["/admin/finance", "finance.view"],
  ["/admin/rates", "rates.view"],
  ["/admin/cargo", "cargo.manage"],
  ["/admin/users", "users.manage"],
  ["/admin/audit", "audit.view"],
  ["/admin/wording", "system.view"],
];

type Tone = "navy" | "sea" | "green" | "amber" | "danger";
const TONE: Record<Tone, string> = {
  navy: "bg-navy/8 text-navy",
  sea: "bg-sea/10 text-sea",
  green: "bg-green/10 text-green",
  amber: "bg-amber/20 text-[#8a5a00]",
  danger: "bg-danger/10 text-danger",
};

function Kpi({
  href,
  icon,
  tone,
  label,
  value,
  sub,
  className = "",
}: {
  href: string;
  icon: IconName;
  tone: Tone;
  label: string;
  value: string;
  sub: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`${className} group rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
          {label}
        </p>
        <span
          className={`grid size-9 place-items-center rounded-xl ${TONE[tone]}`}
        >
          <Icon name={icon} className="size-5" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-extrabold text-navy tabular-nums sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-ink-2">{sub}</p>
    </Link>
  );
}

function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-line bg-white p-5 shadow-sm ${className}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-extrabold text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Monthly columns, one series. Hover a column for its exact figure; the latest month is labelled. */
function Columns({
  data,
  fmt,
  color,
  label,
}: {
  data: { label: string; v: number }[];
  fmt: (n: number) => string;
  color: string;
  label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div>
      <div
        className="flex h-44 items-end gap-2 border-b border-line"
        role="img"
        aria-label={`${label}: ${data.map((d) => `${d.label} ${fmt(d.v)}`).join(", ")}`}
      >
        {data.map((d, i) => (
          <div
            key={d.label}
            className="group relative flex h-full flex-1 flex-col items-center justify-end"
          >
            <span
              className={`pointer-events-none absolute -top-1 z-10 rounded-md bg-navy px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-white ${i === data.length - 1 ? "" : "opacity-0 group-hover:opacity-100"}`}
            >
              {fmt(d.v)}
            </span>
            <div
              className="cnn-grow w-full max-w-10 rounded-t-[4px] transition group-hover:brightness-110"
              style={{
                height: `${(d.v / max) * 78}%`,
                minHeight: d.v > 0 ? 3 : 0,
                background: color,
                animationDelay: `${i * 60}ms`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2 text-[11px] text-ink-2">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center">
            {d.label.split(" ")[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bars({
  rows,
  color,
  empty,
}: {
  rows: { label: string; n: number; href?: string }[];
  color: string;
  empty: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.some((r) => r.n > 0))
    return <p className="py-6 text-center text-sm text-ink-2">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5 text-sm">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.n}`}>
          <div className="flex justify-between gap-2">
            <span className="truncate text-ink">{r.label}</span>
            <span className="font-extrabold tabular-nums">{r.n}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-mist">
            <div
              className="h-2 rounded-full"
              style={{ width: `${(r.n / max) * 100}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Attention({
  items,
  narrow = false,
}: {
  items: {
    label: string;
    n: number;
    sub: string;
    href: string;
    tone: "danger" | "amber";
  }[];
  narrow?: boolean;
}) {
  const total = items.reduce((t, i) => t + i.n, 0);
  return (
    <section
      className={`${narrow ? "h-full" : "mt-5"} rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5`}
    >
      <div className="flex items-center gap-2">
        <span className="relative flex size-2.5">
          {total > 0 && (
            <span className="cnn-ping absolute inline-flex size-full rounded-full bg-danger" />
          )}
          <span
            className={`relative inline-flex size-2.5 rounded-full ${total > 0 ? "bg-danger" : "bg-green"}`}
          />
        </span>
        <h2 className="font-extrabold text-navy">
          {total > 0
            ? "Needs attention now"
            : "All clear: nothing needs attention right now"}
        </h2>
      </div>
      <div
        className={`mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 ${narrow ? "2xl:grid-cols-7" : "lg:grid-cols-7"}`}
      >
        {items.map((i) => (
          <Link
            key={i.label}
            href={i.href}
            className={`rounded-xl border p-3 transition hover:-translate-y-0.5 hover:shadow-md ${i.n === 0 ? "border-line bg-mist/60" : i.tone === "danger" ? "border-danger/30 bg-danger/5" : "border-amber/50 bg-amber/10"}`}
          >
            <p
              className={`text-2xl font-extrabold tabular-nums ${i.n === 0 ? "text-ink-2" : i.tone === "danger" ? "text-danger" : "text-[#8a5a00]"}`}
            >
              {i.n}
            </p>
            <p className="text-sm font-bold text-navy">{i.label}</p>
            <p className="text-xs text-ink-2">{i.n === 0 ? "None" : i.sub}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string; days?: string; service?: string }>;
}) {
  const sp = await searchParams;
  const { denied } = sp;
  const me = await requireStaff();
  const seeFiles = can(me.role, "shipments.view");
  const seeMoney =
    can(me.role, "analytics.view") || can(me.role, "finance.view");
  const first = me.full_name.split(" ")[0];
  const hour = Number(
    new Date().toLocaleString("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Africa/Lagos",
    }),
  );
  const hello =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Lagos",
  });

  const head = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-ink-2">{today}</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
          {hello}, {first}
        </h1>
      </div>
      {seeFiles && (
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/files" className="btn-primary !py-2 text-sm">
            Open client files
          </Link>
          <Link href="/quote" className="btn-ghost !bg-white !py-2 text-sm">
            New quote
          </Link>
        </div>
      )}
    </div>
  );

  const seeBiz = can(me.role, "analytics.view");
  if (!seeFiles && !seeBiz)
    redirect(FALLBACK.find(([, p]) => can(me.role, p))?.[0] ?? "/account");
  if (!seeFiles)
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {head}
        <div className="mt-6">
          <AnalyticsBody sp={sp} embedded />
        </div>
      </div>
    );

  const now = new Date();
  const [a, ships, payments, approvals, events, pt, docsPending] = await Promise.all([
    analytics({ days: "30" }, now),
    db.list("shipments", { order: ["updated_at", "desc"] }),
    db.list("payments", { where: { status: "due" } }),
    db.list("approvals", { where: { status: "pending" } }),
    db.list("stage_events", { order: ["created_at", "desc"], limit: 6 }),
    getConfig("port_times"),
    db.list("documents", { where: { review_status: "pending" } }),
  ]);
  const open = ships.filter(
    (s) => s.status === "active" || s.status === "issue",
  );
  const byId = new Map(ships.map((s) => [s.id, s]));
  // New bookings: files still at stage 1 (documents not yet checked). Documents to check: client uploads waiting for staff.
  const fresh = open.filter((s) => s.current_stage <= 1);
  const docsWaiting = docsPending.filter((d) => !d.purged_at && open.some((s) => s.id === d.shipment_id));
  const docFiles = Array.from(new Set(docsWaiting.map((d) => d.shipment_id)));
  const inPort = (s: Shipment) => {
    const arr = stageByKey(s.service, "arrived", s.cargo);
    return !!arr && s.current_stage >= arr.no;
  };
  const portFiles = open.filter(inPort);
  const clocks = open
    .map((s) => ({ s, c: portClock(s, pt, now) }))
    .filter((x) => x.c);
  const late = clocks.filter((x) => clockLevel(x.c) === "late");
  const soon = clocks.filter((x) => clockLevel(x.c) === "soon");
  const overdue = payments.filter(
    (p) => p.due_at && p.due_at < now.toISOString(),
  );
  const dueTotal = payments.reduce((t, p) => t + p.amount_ngn, 0);
  const mine = approvals.filter((x) => x.requested_by !== me.id);
  const thisMonth = a.trend[a.trend.length - 1];
  const lastMonth = a.trend[a.trend.length - 2];
  const six = a.trend.slice(-6);

  const alerts: { tone: Tone; icon: IconName; text: string; href: string }[] = [
    ...late.map(({ s, c }) => ({
      tone: "danger" as Tone,
      icon: "files" as IconName,
      text: `${s.ref}: port day ${c!.day}, storage charges running`,
      href: `/admin/shipments/${s.id}`,
    })),
    ...soon.map(({ s, c }) => ({
      tone: "amber" as Tone,
      icon: "files" as IconName,
      text: `${s.ref}: port day ${c!.day}, free days ending soon`,
      href: `/admin/shipments/${s.id}`,
    })),
    ...open
      .filter((s) => s.status === "issue")
      .map((s) => ({
        tone: "danger" as Tone,
        icon: "approvals" as IconName,
        text: `${s.ref}: issue raised${s.delay_reason ? `, ${s.delay_reason}` : ""}`,
        href: `/admin/shipments/${s.id}`,
      })),
    ...overdue.map((p) => ({
      tone: "amber" as Tone,
      icon: "finance" as IconName,
      text: `${byId.get(p.shipment_id)?.ref ?? "A file"}: payment overdue${seeMoney ? `, ${ngn(p.amount_ngn)}` : ""}`,
      href: `/admin/shipments/${p.shipment_id}`,
    })),
    ...fresh
      .filter((s) => !s.assigned_to)
      .map((s) => ({
        tone: "amber" as Tone,
        icon: "files" as IconName,
        text: `${s.ref}: new booking, no file owner yet`,
        href: `/admin/shipments/${s.id}`,
      })),
    ...docFiles.map((id) => {
      const n = docsWaiting.filter((d) => d.shipment_id === id).length;
      return {
        tone: "sea" as Tone,
        icon: "audit" as IconName,
        text: `${byId.get(id)?.ref ?? "A file"}: ${n} document${n > 1 ? "s" : ""} to check`,
        href: `/admin/shipments/${id}#documents`,
      };
    }),
    ...open
      .filter((s) => s.review_status === "pending")
      .map((s) => ({
        tone: "sea" as Tone,
        icon: "audit" as IconName,
        text: `${s.ref}: quote waiting for manual review`,
        href: `/admin/shipments/${s.id}`,
      })),
    ...(mine.length
      ? [
          {
            tone: "sea" as Tone,
            icon: "approvals" as IconName,
            text: `${mine.length} request${mine.length > 1 ? "s" : ""} waiting for your approval`,
            href: "/admin/approvals",
          },
        ]
      : []),
  ].slice(0, 8);

  const serviceRows = ALL_SERVICES.map((s) => ({
    label: SERVICE_LABEL[s],
    n: open.filter((x) => x.service === s).length,
  })).filter((r) => r.n > 0);
  const change =
    lastMonth && lastMonth.feeEarned > 0
      ? Math.round(
          ((thisMonth.feeEarned - lastMonth.feeEarned) / lastMonth.feeEarned) *
            100,
        )
      : null;

  const strip = (narrow = false) => (
    <Attention
      narrow={narrow}
      items={[
        {
          label: "Approvals waiting",
          n: mine.length,
          sub: "Maker-checker requests for you",
          href: "/admin/approvals",
          tone: "amber",
        },
        {
          label: "New bookings",
          n: fresh.length,
          sub: `${fresh.filter((s) => !s.assigned_to).length} without a file owner`,
          href: "/admin/files?f=new",
          tone: "amber",
        },
        {
          label: "Documents to check",
          n: docsWaiting.length,
          sub: `On ${docFiles.length} file${docFiles.length === 1 ? "" : "s"}`,
          href: "/admin/files?f=docs",
          tone: "amber",
        },
        {
          label: "Overdue payments",
          n: overdue.length,
          sub: seeMoney
            ? ngnShort(overdue.reduce((t, p) => t + p.amount_ngn, 0)) + " owed"
            : "Clients to chase",
          href: "/admin/files?f=due",
          tone: "danger",
        },
        {
          label: "Port clock risk",
          n: late.length + soon.length,
          sub: `${late.length} past free days · ${soon.length} close`,
          href: "/admin/files?f=port",
          tone: late.length ? "danger" : "amber",
        },
        {
          label: "Issues or delays",
          n: open.filter((s) => s.status === "issue" || !!s.delay_reason)
            .length,
          sub: "Files flagged by the team",
          href: "/admin/files?f=issue",
          tone: "danger",
        },
        {
          label: "Manual reviews",
          n: ships.filter(
            (s) =>
              s.review_status === "pending" || s.review_status === "rejected",
          ).length,
          sub: "Quotes to check",
          href: "/admin/files?f=review",
          tone: "amber",
        },
      ]}
    />
  );

  if (seeBiz) {
    const days = sp.days ?? "90";
    const months = periods("this_month");
    const [mixData, expenses, ps, pnl] = await Promise.all([
      analytics({ days }, now),
      db.list("expenses", { where: { status: "active" } }),
      getConfig("profit_share"),
      profitAndLoss([months.cur, months.prev]),
    ]);
    const [feeNow, feePrev] = pnl.statements.map((x) => x.fees);
    const feeChange = feePrev
      ? Math.round(((feeNow - feePrev) / feePrev) * 100)
      : null;
    const n = Number(days) || 0;
    const period =
      n === 365 ? "Last 12 months" : n ? `Last ${n} days` : "All time";
    const since = n
      ? new Date(now.getTime() - n * 86_400_000).toISOString().slice(0, 10)
      : "";
    const groups = groupCategories(ps.categories);
    const spent = expenses.filter(
      (e) => e.kind === "expense" && e.spent_on >= since,
    );
    const byGroup = new Map<
      string,
      { group: string; index: number; amount: number }
    >();
    for (const e of spent) {
      const gi = groups.findIndex((g) => g.items.includes(e.category));
      const name = gi >= 0 ? groups[gi].group || "Other" : "Other";
      const cur = byGroup.get(name) ?? { group: name, index: gi, amount: 0 };
      cur.amount += Number(e.amount_ngn);
      byGroup.set(name, cur);
    }
    const spentTotal = spent.reduce((t, e) => t + Number(e.amount_ngn), 0);
    const seeSpend =
      can(me.role, "pnl.view") || can(me.role, "expenses.record");
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {denied && (
          <p className="mb-4 rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
            Your role doesn&apos;t include that page. Ask the owner if you need
            it.
          </p>
        )}
        {head}
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
          <div className="flex min-w-0 flex-col gap-4">
            {strip(true)}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <Kpi
                href="/admin/files"
                icon="files"
                tone="navy"
                label="Open files"
                value={String(open.length)}
                sub={`${open.filter((s) => s.status === "issue").length} with an issue`}
              />
              <Kpi
                href="/admin/files?f=due"
                icon="finance"
                tone="amber"
                label="Payments due"
                value={ngnShort(dueTotal)}
                sub={`${payments.length} bills · ${overdue.length} overdue`}
              />
              <Kpi
                href="/admin/finance/pnl"
                icon="analytics"
                tone="green"
                label="Fee received this month"
                value={ngnShort(feeNow)}
                sub={
                  feeChange === null
                    ? `So far in ${months.cur.label}`
                    : `${feeChange >= 0 ? "▲" : "▼"} ${Math.abs(feeChange)}% on ${months.prev.label}`
                }
              />
              <Kpi
                href="/admin/files?f=port"
                icon="cargo"
                tone={late.length ? "danger" : "sea"}
                label="At the port"
                value={String(portFiles.length)}
                sub={
                  late.length || soon.length
                    ? `${late.length} past free days · ${soon.length} close`
                    : "None near the free-day limit"
                }
              />
            </div>
            <Panel
              title="Look at these first"
              action={
                <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-bold text-ink-2">
                  {alerts.length}
                </span>
              }
            >
              {alerts.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-2">
                  All clear. Nothing needs attention right now.
                </p>
              ) : (
                <ul className="grid gap-1 sm:grid-cols-2">
                  {alerts.map((al, i) => (
                    <li key={i}>
                      <Link
                        href={al.href}
                        className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-mist"
                      >
                        <span
                          className={`grid size-8 shrink-0 place-items-center rounded-lg ${TONE[al.tone]}`}
                        >
                          <Icon name={al.icon} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">{al.text}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
          <aside
            className="flex min-w-0 flex-col gap-4"
            aria-label="Services and spending"
          >
            <Donut
              title="Most used services"
              period={period}
              slices={serviceSlices(mixData.byService)}
              centre={String(
                mixData.byService.reduce((t, r) => t + r.bookings, 0),
              )}
              unit={(v) => String(v)}
              note="Bookings by service, with our fee earned on each."
              more="/admin/analytics"
              empty="No bookings in this period yet."
            />
            {seeSpend && (
              <Donut
                title="Where we spend money"
                period={period}
                slices={expenseSlices([...byGroup.values()])}
                centre={ngnShort(spentTotal)}
                unit={ngnShort}
                note="Running costs by group. Client duty and freight are not included."
                more={`/admin/finance/reports?r=expenses&p=custom&from=${since || "2020-01-01"}&to=${now.toISOString().slice(0, 10)}`}
                empty="No expenses recorded in this period."
              />
            )}
          </aside>
        </div>
        {open.length > 0 && (
          <div className="mt-6">
            <RouteMap
              title={`Open files on the route (${open.length})`}
              dots={open.map((s) => ({
                id: s.id,
                label: s.ref,
                sub: `${fileTitleShort(s)} · ${PHASE_LABEL[phaseOf(s).phase]}`,
                href: `${BASE_PATH}/admin/shipments/${s.id}`,
                pos: routePosition(s),
                tone:
                  s.status === "issue" || s.delay_reason ? "warn" : undefined,
              }))}
            />
          </div>
        )}
        <div className="mt-6">
          <AnalyticsBody sp={sp} embedded />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {denied && (
        <p className="mb-4 rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          Your role doesn&apos;t include that page. Ask the owner if you need
          it.
        </p>
      )}
      {head}
      {strip()}

      <div
        className={`mt-6 grid grid-cols-2 gap-3 sm:gap-4 ${seeMoney ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}
      >
        <Kpi
          href="/admin/files"
          icon="files"
          tone="navy"
          label="Open files"
          value={String(open.length)}
          sub={`${open.filter((s) => s.status === "issue").length} with an issue`}
        />
        <Kpi
          href="/admin/files?f=due"
          icon="finance"
          tone="amber"
          label="Payments due"
          value={String(payments.length)}
          sub={
            seeMoney
              ? `${ngnShort(dueTotal)} · ${overdue.length} overdue`
              : `${overdue.length} overdue`
          }
        />
        {seeMoney && (
          <Kpi
            href="/admin/analytics"
            icon="analytics"
            tone="green"
            label="Fee earned this month"
            value={ngnShort(thisMonth?.feeEarned ?? 0)}
            sub={
              change === null
                ? `Cash in ${ngnShort(thisMonth?.cashIn ?? 0)}`
                : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% on last month`
            }
          />
        )}
        <Kpi
          href="/admin/files?f=port"
          icon="cargo"
          tone={late.length ? "danger" : "sea"}
          label="At the port"
          value={String(portFiles.length)}
          sub={
            late.length || soon.length
              ? `${late.length} past free days · ${soon.length} close`
              : "None near the free-day limit"
          }
        />
        <Kpi
          href="/admin/approvals"
          icon="approvals"
          tone="sea"
          label="Approvals"
          value={String(mine.length)}
          sub={mine.length ? "Waiting for you" : "Nothing waiting"}
          className={seeMoney ? "col-span-2 lg:col-span-1" : ""}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {seeMoney ? (
          <>
            <Panel
              title="Bookings per month"
              action={<span className="text-xs text-ink-2">Last 6 months</span>}
            >
              <Columns
                data={six.map((m) => ({ label: m.label, v: m.bookings }))}
                fmt={(n) => String(n)}
                color="#1d5fa8"
                label="Bookings per month"
              />
            </Panel>
            <Panel
              title="Fee earned per month"
              action={
                <Link
                  href="/admin/analytics"
                  className="text-xs font-bold text-sea hover:underline"
                >
                  Full analytics →
                </Link>
              }
            >
              <Columns
                data={six.map((m) => ({ label: m.label, v: m.feeEarned }))}
                fmt={ngnShort}
                color="#00a65a"
                label="Fee earned per month"
              />
            </Panel>
          </>
        ) : (
          <Panel title="Open files by service" className="lg:col-span-2">
            <Bars
              rows={serviceRows}
              color="#1d5fa8"
              empty="No open files yet."
            />
          </Panel>
        )}
        <Panel
          title="Look at these first"
          action={
            <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-bold text-ink-2">
              {alerts.length}
            </span>
          }
        >
          {alerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-2">
              All clear. Nothing needs attention right now.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {alerts.map((al, i) => (
                <li key={i}>
                  <Link
                    href={al.href}
                    className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-mist"
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-lg ${TONE[al.tone]}`}
                    >
                      <Icon name={al.icon} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">{al.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <Panel
          title="Open files by stage"
          action={
            <Link
              href="/admin/files"
              className="text-xs font-bold text-sea hover:underline"
            >
              All files →
            </Link>
          }
        >
          <Bars
            rows={a.pipeline
              .slice(0, 7)
              .map((p) => ({ label: p.stage, n: p.n }))}
            color="#1d5fa8"
            empty="No open files yet."
          />
        </Panel>
        {seeMoney && (
          <Panel title="Open files by service">
            <Bars
              rows={serviceRows}
              color="#00a65a"
              empty="No open files yet."
            />
          </Panel>
        )}
        <Panel
          title="Recent activity"
          className={seeMoney ? "" : "lg:col-span-2"}
        >
          {events.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-2">
              No activity yet.
            </p>
          ) : (
            <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-4 text-sm">
              {events.map((e) => {
                const s = byId.get(e.shipment_id);
                return (
                  <li key={e.id} className="relative">
                    <span
                      className={`absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-2 ring-white ${e.kind === "issue" || e.kind === "delay" ? "bg-danger" : e.kind === "completed" ? "bg-green" : "bg-sea"}`}
                    />
                    <p>
                      {s ? (
                        <Link
                          href={`/admin/shipments/${s.id}`}
                          className="font-bold text-sea hover:underline"
                        >
                          {s.ref}
                        </Link>
                      ) : (
                        "A file"
                      )}{" "}
                      {e.kind === "completed"
                        ? "reached"
                        : e.kind === "issue"
                          ? "issue at"
                          : e.kind === "delay"
                            ? "delay at"
                            : "update at"}{" "}
                      {s
                        ? stageTitle(s.service, e.stage, s.cargo)
                        : `stage ${e.stage}`}
                    </p>
                    <p className="text-xs text-ink-2">
                      {e.actor_name} · {dateTime(e.created_at)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}

const fileTitleShort = (s: Shipment) =>
  s.cargo
    ? `Container ${s.cargo.container_no || ""}`.trim()
    : `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`;
