import Link from "next/link";
import { analytics } from "@/lib/analytics";
import { Sparkline } from "@/components/Sparkline";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { ngn, ngnShort } from "@/lib/format";
import { can, ROLE_LABEL } from "@/lib/roles";
import { ALL_SERVICES, SERVICE_LABEL } from "@/lib/stages";

export type SP = { days?: string; service?: string };
const RANGES: [string, string][] = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["365", "Last 12 months"],
  ["", "All time"],
];

function Tile({
  label,
  value,
  sub,
  tone,
  spark,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "warn";
  spark?: number[];
}) {
  const d = spark && spark.length >= 2 ? spark.at(-1)! - spark.at(-2)! : 0;
  return (
    <div className={`card p-4 ${tone === "warn" ? "border-amber" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-extrabold tracking-wider text-ink-2 uppercase">
          {label}
        </p>
        {spark && spark.length >= 2 && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${d >= 0 ? "bg-green/10 text-green" : "bg-amber/30 text-navy"}`}
          >
            {d >= 0 ? "▲" : "▼"} vs last month
          </span>
        )}
      </div>
      <p className="mt-1 text-2xl font-extrabold text-navy tabular-nums">
        {value}
      </p>
      {spark && <Sparkline data={spark} className="mt-1" />}
      {sub && <p className="mt-0.5 text-xs text-ink-2">{sub}</p>}
    </div>
  );
}

function Card({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-5 ${className}`}>
      <h2 className="text-lg font-extrabold">{title}</h2>
      {note && <p className="mb-3 text-xs text-ink-2">{note}</p>}
      <div className={note ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

/** Horizontal bars, one series: label, bar, value. Hover shows the exact figure. */
function HBars({
  rows,
  fmt = (n: number) => String(n),
  empty,
}: {
  rows: { label: string; n: number }[];
  fmt?: (n: number) => string;
  empty: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length || rows.every((r) => r.n === 0))
    return <p className="text-sm text-ink-2">{empty}</p>;
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2"
          title={`${r.label}: ${fmt(r.n)}`}
        >
          <span className="truncate text-ink-2">{r.label}</span>
          <span className="h-3 rounded-r bg-mist">
            <span
              className="block h-3 rounded-r bg-sea"
              style={{ width: `${(r.n / max) * 100}%` }}
            />
          </span>
          <span className="tabular-nums font-bold">{fmt(r.n)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Monthly columns, one series, with the value on hover and on the last bar. */
function Columns({
  data,
  fmt,
  label,
}: {
  data: { label: string; v: number }[];
  fmt: (n: number) => string;
  label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div>
      <div
        className="flex h-36 items-end gap-1 border-b border-line"
        role="img"
        aria-label={label}
      >
        {data.map((d, i) => (
          <div
            key={d.label}
            className="group relative flex h-full flex-1 flex-col justify-end"
            title={`${d.label}: ${fmt(d.v)}`}
          >
            {i === data.length - 1 && d.v > 0 && (
              <span className="mb-0.5 text-center text-[10px] font-bold text-ink-2">
                {fmt(d.v)}
              </span>
            )}
            <div
              className="rounded-t bg-green group-hover:opacity-80"
              style={{
                height: `${(d.v / max) * 100}%`,
                minHeight: d.v > 0 ? 2 : 0,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 text-[10px] text-ink-2">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 text-center">
            {i % 2 === data.length % 2 ? "" : d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Quotes and bookings per month, side by side on one count axis. */
function PairColumns({
  data,
}: {
  data: { label: string; a: number; b: number }[];
}) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs font-bold">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-sea" /> Quotes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-green" /> Bookings
        </span>
      </div>
      <div
        className="flex h-36 items-end gap-1 border-b border-line"
        role="img"
        aria-label="Quotes and bookings by month"
      >
        {data.map((d) => (
          <div
            key={d.label}
            className="flex h-full flex-1 items-end gap-[2px]"
            title={`${d.label}: ${d.a} quotes, ${d.b} bookings`}
          >
            <div
              className="flex-1 rounded-t bg-sea"
              style={{
                height: `${(d.a / max) * 100}%`,
                minHeight: d.a > 0 ? 2 : 0,
              }}
            />
            <div
              className="flex-1 rounded-t bg-green"
              style={{
                height: `${(d.b / max) * 100}%`,
                minHeight: d.b > 0 ? 2 : 0,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 text-[10px] text-ink-2">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 text-center">
            {i % 2 === data.length % 2 ? "" : d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The business analytics dashboard. Used on Staff > Analytics and as the staff landing page. */
export async function AnalyticsBody({
  sp,
  embedded = false,
}: {
  sp: SP;
  embedded?: boolean;
}) {
  const me = await requirePerm("analytics.view", "/admin/analytics");
  const days = sp.days ?? "90";
  const a = await analytics({ days, service: sp.service });
  const k = a.kpi;
  const [profs, quotes, ships] = await Promise.all([
    db.list("profiles"),
    db.list("quotes"),
    db.list("shipments"),
  ]);
  const bookedBy = new Set(ships.map((x) => x.user_id));
  const srcRows = Object.entries(
    profs
      .filter((p) => p.role === "customer")
      .reduce<Record<string, { n: number; booked: number }>>((o, p) => {
        const key = p.source || "Not given";
        o[key] = {
          n: (o[key]?.n ?? 0) + 1,
          booked: (o[key]?.booked ?? 0) + (bookedBy.has(p.id) ? 1 : 0),
        };
        return o;
      }, {}),
  ).sort((x, y) => y[1].n - x[1].n);
  const optIns = quotes.filter(
    (q) => q.followup_opt_in || (q.followups_sent ?? 0) > 0,
  );
  const recovered = optIns.filter((q) =>
    ships.some((x) => x.quote_id === q.id),
  ).length;
  const qs = new URLSearchParams(
    Object.entries({ days, service: sp.service ?? "" }).filter(
      ([, v]) => v,
    ) as [string, string][],
  ).toString();
  const range = RANGES.find(([v]) => v === days)?.[1] ?? "All time";
  return (
    <div
      className={
        embedded
          ? "flex flex-col gap-5"
          : "mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="text-2xl font-extrabold tracking-tight">
              How the business is doing
            </h2>
          ) : (
            <h1 className="text-3xl font-extrabold tracking-tight">
              Business analytics
            </h1>
          )}
          <p className="mt-1 max-w-3xl text-ink-2">
            {embedded ? "Demand" : "How the business is doing: demand"},
            conversion, our fee income, speed, risk, clients and staff. Revenue
            means our fee only; duty, freight and port charges pass through and
            are never counted.
          </p>
        </div>
        {can(me.role, "analytics.export") && (
          <a
            href={`/admin/analytics/export?${qs}`}
            className="btn-ghost !py-2 text-sm"
          >
            Files CSV
          </a>
        )}
      </div>

      <form className="card flex flex-wrap items-end gap-2 p-3">
        <label className="field">
          Period
          <select name="days" defaultValue={days} className="input">
            {RANGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Service
          <select
            name="service"
            defaultValue={sp.service ?? ""}
            className="input"
          >
            <option value="">All services</option>
            {ALL_SERVICES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-navy !py-2.5">Show</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          label="Quotes"
          spark={a.trend.map((t) => t.quotes)}
          value={String(k.quotes)}
          sub={`${range} · ${k.indicativeShare}% indicative`}
        />
        <Tile
          label="Bookings"
          spark={a.trend.map((t) => t.bookings)}
          value={String(k.bookings)}
          sub={`${k.conversion}% of quotes booked`}
        />
        <Tile
          label="Our fee booked"
          spark={a.trend.map((t) => t.feeEarned)}
          value={ngnShort(k.feeBooked)}
          sub={`${ngnShort(k.feeEarned)} earned so far · avg ${ngnShort(k.avgFee)}`}
        />
        <Tile
          label="Estimated margin"
          value={ngnShort(k.estimatedMargin)}
          sub="Fee plus exchange-rate buffer, before overheads"
        />
        <Tile
          label="Cash received"
          value={ngnShort(k.cashIn)}
          sub="All client payments, incl. pass-through"
        />
        <Tile
          label="Outstanding"
          value={ngnShort(k.outstanding)}
          sub={`${k.overdueCount} overdue, ${ngnShort(k.overdueAmount)}`}
          tone={k.overdueCount ? "warn" : undefined}
        />
        <Tile
          label="Open files"
          value={String(k.open)}
          sub={`${k.issues} with an issue · ${a.unassigned} unassigned`}
          tone={k.issues ? "warn" : undefined}
        />
        <Tile
          label="Completed"
          value={String(k.completed)}
          sub={
            k.completed
              ? `${k.cycleDays} days on average, booking to finish`
              : "None in this period"
          }
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Quotes and bookings by month"
          note="Last 12 months, for the chosen service."
        >
          <PairColumns
            data={a.trend.map((t) => ({
              label: t.label,
              a: t.quotes,
              b: t.bookings,
            }))}
          />
        </Card>
        <Card
          title="Our fee booked by month"
          note="Fee on files booked that month, last 12 months."
        >
          <Columns
            data={a.trend.map((t) => ({ label: t.label, v: t.feeEarned }))}
            fmt={ngnShort}
            label="Fee earned by month"
          />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="From quote to finished file"
          note={`Quotes made in the period (${range.toLowerCase()}) and how far they got.`}
        >
          <HBars
            rows={a.funnel.map((f) => ({ label: f.step, n: f.n }))}
            empty="No quotes in this period."
          />
          {a.funnel[0].n > 0 && (
            <p className="mt-3 text-xs text-ink-2">
              Biggest drop:{" "}
              {(() => {
                let worst = 1;
                for (let i = 1; i < a.funnel.length; i++)
                  if (
                    a.funnel[i - 1].n - a.funnel[i].n >
                    a.funnel[worst - 1].n - a.funnel[worst].n
                  )
                    worst = i;
                return `${a.funnel[worst - 1].step} → ${a.funnel[worst].step} (${a.funnel[worst - 1].n - a.funnel[worst].n} lost)`;
              })()}
            </p>
          )}
        </Card>
        <Card
          title="Open files by what they wait for"
          note="The next step on each open file."
        >
          <HBars
            rows={a.pipeline.map((p) => ({ label: p.stage, n: p.n }))}
            empty="No open files."
          />
        </Card>
      </div>

      <Card
        title="By service"
        note={`Quotes and bookings in the period (${range.toLowerCase()}).`}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-ink-2 uppercase">
              <tr>
                <th className="py-2">Service</th>
                <th className="py-2 text-right">Quotes</th>
                <th className="py-2 text-right">Bookings</th>
                <th className="py-2 text-right">Booked</th>
                <th className="py-2 text-right">Avg quote</th>
                <th className="py-2 text-right">Fee earned</th>
                <th className="py-2 text-right">Est. margin</th>
              </tr>
            </thead>
            <tbody>
              {a.byService.map((r) => (
                <tr key={r.service} className="border-t border-line">
                  <td className="py-2 font-bold">{r.label}</td>
                  <td className="py-2 text-right tabular-nums">{r.quotes}</td>
                  <td className="py-2 text-right tabular-nums">{r.bookings}</td>
                  <td className="py-2 text-right tabular-nums">
                    {r.conversion}%
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {ngnShort(r.avgQuote)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {ngn(r.feeEarned)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {ngn(r.margin)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Time per stage"
          note="Average days each stage took, against the typical days set in Wording. Slower than typical is marked."
        >
          {a.stageTime.length === 0 ? (
            <p className="text-sm text-ink-2">
              No stages completed in this period.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-2 uppercase">
                <tr>
                  <th className="py-1.5">Stage</th>
                  <th className="py-1.5 text-right">Average</th>
                  <th className="py-1.5 text-right">Typical</th>
                  <th className="py-1.5 text-right">Files</th>
                </tr>
              </thead>
              <tbody>
                {a.stageTime.map((s) => (
                  <tr key={s.key} className="border-t border-line">
                    <td className="py-1.5">{s.title}</td>
                    <td
                      className={`py-1.5 text-right tabular-nums ${s.avg > s.typical + 0.5 ? "font-extrabold text-[#8a5a00]" : ""}`}
                    >
                      {s.avg} d{s.avg > s.typical + 0.5 ? " ▲" : ""}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {s.typical} d
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {s.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card
          title="Risk on open files"
          note="Where money or time is at risk right now."
        >
          <div className="grid grid-cols-2 gap-2 text-sm">
            <p className="rounded-lg bg-mist p-3">
              <b className="block text-xl tabular-nums">{a.risk.port.late}</b>
              Port charges already running
            </p>
            <p className="rounded-lg bg-mist p-3">
              <b className="block text-xl tabular-nums">{a.risk.port.soon}</b>
              Free days end within 2 days
            </p>
            <p className="rounded-lg bg-mist p-3">
              <b className="block text-xl tabular-nums">{a.risk.delayed}</b>
              Files with a recorded delay
            </p>
            <p className="rounded-lg bg-mist p-3">
              <b className="block text-xl tabular-nums">
                {a.risk.reviews + a.risk.firmWaiting}
              </b>
              Waiting on agent review or client re-accept
            </p>
          </div>
          {a.risk.delays.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs font-bold text-ink-2">
                Delays by responsible party
              </p>
              <HBars
                rows={a.risk.delays.map((d) => ({ label: d.party, n: d.n }))}
                empty=""
              />
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Top clients"
          note={`By our fee on files booked in the period. Clients who booked: ${a.clients.active}. Booked more than once: ${a.clients.repeat}. New sign-ups: ${a.clients.signups}.`}
        >
          {a.clients.top.length === 0 ? (
            <p className="text-sm text-ink-2">No bookings in this period.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {a.clients.top.map((c) => (
                  <tr
                    key={c.id}
                    className="border-t border-line first:border-0"
                  >
                    <td className="py-1.5 font-bold">{c.name}</td>
                    <td className="py-1.5 text-xs text-ink-2">{c.type}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {c.files} files
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {ngn(c.fee)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card
          title="Clients by account type"
          note="Fee on files booked in the period."
        >
          <HBars
            rows={a.clients.byType.map((t) => ({
              label: `${t.label} (${t.clients})`,
              n: t.fee,
            }))}
            fmt={ngnShort}
            empty="No bookings in this period."
          />
          <p className="mt-4 mb-1 text-xs font-bold text-ink-2">
            Most quoted makes
          </p>
          <HBars
            rows={a.topMakes.map((m) => ({ label: m.make, n: m.n }))}
            empty="No quotes in this period."
          />
        </Card>
      </div>

      <Card
        title="Staff workload"
        note={`Open files assigned to each person, and what they recorded in the period. ${a.unassigned} open files have no one assigned.`}
      >
        {a.workload.length === 0 ? (
          <p className="text-sm text-ink-2">
            No staff activity in this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-ink-2 uppercase">
                <tr>
                  <th className="py-2">Staff</th>
                  <th className="py-2">Role</th>
                  <th className="py-2 text-right">Open files</th>
                  <th className="py-2 text-right">Stages completed</th>
                  <th className="py-2 text-right">Updates, issues, delays</th>
                </tr>
              </thead>
              <tbody>
                {a.workload.map((w) => (
                  <tr key={w.id} className="border-t border-line">
                    <td className="py-2 font-bold">{w.name}</td>
                    <td className="py-2 text-ink-2">{ROLE_LABEL[w.role]}</td>
                    <td className="py-2 text-right tabular-nums">{w.open}</td>
                    <td className="py-2 text-right tabular-nums">
                      {w.stagesDone}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {w.updates}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card
        title="Where clients heard about us"
        note={`From sign-up and saved quotes. Quote reminders: ${optIns.length} clients asked for one, ${recovered} later booked.`}
      >
        <HBars
          rows={srcRows.map(([label, v]) => ({
            label: `${label} (${v.booked} booked)`,
            n: v.n,
          }))}
          empty="No answers yet."
        />
      </Card>
      <p className="text-xs text-ink-2">
        Money detail per file is on the{" "}
        <Link href="/admin/finance" className="font-bold text-sea underline">
          Finance
        </Link>{" "}
        page.
      </p>
    </div>
  );
}
