import Link from "next/link";
import { ngnShort } from "@/lib/format";

/** Fixed colour per service, so a service keeps its colour whatever its rank. */
const SERVICE_COLOR: Record<string, string> = { full: "#0a1f3d", clear_only: "#00a65a", clear_deliver: "#1d5fa8", ship_only: "#ffb020", ship_support: "#8a9bb3" };
/** Colours for expense groups, by the group's place in the category list (stable per group). */
const GROUP_COLORS = ["#0a1f3d", "#00a65a", "#1d5fa8", "#ffb020", "#c2410c", "#6d28d9", "#0e7490", "#be185d"];
export const OTHER_COLOR = "#b8c3d3";

export type Slice = { key: string; label: string; value: number; color: string; right: string; tip: string };

/** Ranked donut with a legend: rank, colour, name, main figure, share and a second figure. */
export function Donut({
  title,
  period,
  slices,
  centre,
  unit,
  note,
  more,
  empty,
}: {
  title: string;
  period: string;
  slices: Slice[];
  centre: string;
  unit: (n: number) => string;
  note: string;
  more: string;
  empty: string;
}) {
  const total = slices.reduce((t, r) => t + r.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((t, r) => t + (r.value / (total || 1)) * C, 0));
  return (
    <section className="flex h-full flex-col rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-extrabold text-navy">{title}</h2>
        <span className="text-xs text-ink-2">{period}</span>
      </div>
      {total === 0 ? (
        <p className="py-8 text-center text-sm text-ink-2">{empty}</p>
      ) : (
        <div className="mt-3 flex flex-1 flex-col items-center gap-4 sm:flex-row lg:flex-col">
          <svg viewBox="0 0 100 100" className="size-36 shrink-0" role="img" aria-label={`${title}: ${slices.map((r) => `${r.label} ${unit(r.value)}`).join(", ")}`}>
            <g transform="rotate(-90 50 50)">
              <circle cx="50" cy="50" r={R} fill="none" stroke="#eef2f7" strokeWidth="14" />
              {slices.map((r, i) => {
                const len = (r.value / total) * C;
                const gap = slices.length > 1 ? Math.min(1.6, len / 3) : 0;
                const el = (
                  <circle
                    key={r.key}
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    stroke={r.color}
                    strokeWidth="14"
                    strokeDasharray={`${Math.max(0, len - gap)} ${C}`}
                    strokeDashoffset={-starts[i]}
                  >
                    <title>{r.tip}</title>
                  </circle>
                );
                return el;
              })}
            </g>
            <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize={centre.length > 5 ? 14 : 20} fontWeight="800" fill="#0a1f3d">
              {centre}
            </text>
          </svg>
          <ol className="flex w-full min-w-0 flex-1 flex-col gap-1.5 text-sm">
            {slices.map((r, i) => (
              <li key={r.key} className="flex items-center gap-2" title={r.tip}>
                <span className="w-3 text-xs font-bold text-ink-2 tabular-nums">{i + 1}</span>
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="font-extrabold tabular-nums">{unit(r.value)}</span>
                <span className="w-9 text-right text-xs text-ink-2 tabular-nums">{Math.round((r.value / total) * 100)}%</span>
                {r.right && <span className="w-14 text-right text-xs text-ink-2 tabular-nums">{r.right}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-2">
        {note}{" "}
        <Link href={more} className="font-bold text-sea hover:underline">
          More →
        </Link>
      </p>
    </section>
  );
}

export type MixRow = { service: string; label: string; bookings: number; feeEarned: number };

export function serviceSlices(rows: MixRow[]): Slice[] {
  const total = rows.reduce((t, r) => t + r.bookings, 0);
  return rows
    .filter((r) => r.bookings > 0)
    .sort((a, b) => b.bookings - a.bookings || b.feeEarned - a.feeEarned)
    .map((r) => ({
      key: r.service,
      label: r.label,
      value: r.bookings,
      color: SERVICE_COLOR[r.service] ?? OTHER_COLOR,
      right: ngnShort(r.feeEarned),
      tip: `${r.label}: ${r.bookings} bookings (${Math.round((r.bookings / (total || 1)) * 100)}%), ${ngnShort(r.feeEarned)} fee earned`,
    }));
}

/** Top expense groups, the rest folded into "Everything else". */
export function expenseSlices(byGroup: { group: string; index: number; amount: number }[], top = 5): Slice[] {
  const sorted = byGroup.filter((g) => g.amount > 0).sort((a, b) => b.amount - a.amount);
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((t, g) => t + g.amount, 0);
  const out: Slice[] = head.map((g) => ({
    key: g.group,
    label: g.group,
    value: g.amount,
    color: g.index >= 0 ? GROUP_COLORS[g.index % GROUP_COLORS.length] : OTHER_COLOR,
    right: "",
    tip: `${g.group}: ${ngnShort(g.amount)}`,
  }));
  if (rest > 0) out.push({ key: "_rest", label: "Everything else", value: rest, color: OTHER_COLOR, right: "", tip: `Everything else: ${ngnShort(rest)}` });
  return out;
}
