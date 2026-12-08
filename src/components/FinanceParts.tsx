import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { date, ngn } from "@/lib/format";
import { PRESETS, type Period } from "@/lib/pnl";

export type PeriodSP = { p?: string; from?: string; to?: string };

export const change = (a: number, b: number) => {
  if (!b) return a ? "new" : "–";
  const pct = Math.round(((a - b) / Math.abs(b)) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
};
export const tone = (n: number) => (n < 0 ? "text-danger" : "");
export const periodQs = (sp: PeriodSP) => new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && ["p", "from", "to"].includes(k)) as [string, string][]).toString();

export function Tile({ label, value, prev, prevLabel, good = true }: { label: string; value: number; prev: number; prevLabel: string; good?: boolean }) {
  const up = value >= prev;
  const ch = change(value, prev);
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${tone(value)}`}>{ngn(value)}</p>
      <p className={`mt-0.5 text-xs font-semibold ${ch === "–" ? "text-ink-2" : up === good ? "text-green" : "text-danger"}`}>
        {ch === "–" ? "No change" : ch === "new" ? `Nothing in ${prevLabel}` : `${ch} on ${prevLabel}`}
      </p>
    </div>
  );
}

export function Row({ label, a, b, strong, sub, neg }: { label: React.ReactNode; a: number; b: number; strong?: boolean; sub?: boolean; neg?: boolean }) {
  return (
    <tr className={strong ? "border-t-2 border-navy/20 font-extrabold" : "border-t border-line"}>
      <td className={`py-2 pr-3 ${sub ? "pl-4 text-ink-2" : ""}`}>{label}</td>
      <td className={`py-2 text-right tabular-nums ${tone(a)}`}>{neg && a ? `(${ngn(a)})` : ngn(a)}</td>
      <td className={`py-2 text-right tabular-nums text-ink-2 ${tone(b)}`}>{neg && b ? `(${ngn(b)})` : ngn(b)}</td>
      <td className="hidden py-2 text-right text-xs text-ink-2 tabular-nums sm:table-cell">{change(a, b)}</td>
    </tr>
  );
}

const TABS = [
  ["/admin/finance", "Overview"],
  ["/admin/finance/pnl", "Profit & Loss"],
  ["/admin/finance/profit-sharing", "Profit Sharing"],
  ["/admin/finance/expenses", "Expenses"],
  ["/admin/finance/reports", "Reports"],
] as const;

/** Page head for the Finance pages: tabs, title, intro, downloads, period picker and the printed letterhead. */
export function FinanceHead({
  here,
  title,
  intro,
  sp,
  cur,
  allowed,
  exportHref,
  noPeriodForm,
}: {
  here: string;
  title: string;
  intro: React.ReactNode;
  sp?: PeriodSP;
  cur?: Period;
  allowed: string[];
  exportHref?: string | null;
  noPeriodForm?: boolean;
}) {
  const qs = sp ? periodQs(sp) : "";
  return (
    <>
      <div className="mb-4 hidden items-center justify-between border-b-2 border-green pb-3 print:flex">
        <Logo size={30} />
        <p className="text-sm text-ink-2">
          {title}
          {cur ? ` · ${cur.label}` : ""} · printed {date(new Date().toISOString())}
        </p>
      </div>
      <nav className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b border-line print:hidden" aria-label="Finance">
        {TABS.filter(([h]) => allowed.includes(h)).map(([h, l]) => (
          <Link
            key={h}
            href={h === "/admin/finance" || !qs ? h : `${h}?${qs}`}
            aria-current={h === here ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-bold ${h === here ? "border-green text-navy" : "border-transparent text-ink-2 hover:text-navy"}`}
          >
            {l}
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-3xl text-ink-2">{intro}</p>
        </div>
        {sp && (
          <div className="flex gap-2 print:hidden">
            {exportHref && (
              <a href={exportHref.includes("?") || !qs ? exportHref : `${exportHref}?${qs}`} className="btn-ghost !py-2 text-sm">
                Download for Excel
              </a>
            )}
            <PrintButton />
          </div>
        )}
      </div>
      {sp && cur && !noPeriodForm && (
        <form className="card mt-5 flex flex-wrap items-end gap-2 p-4 print:hidden">
          <label className="field min-w-40 flex-1">
            <span>Period</span>
            <select name="p" defaultValue={sp.p ?? "this_month"} className="input">
              {PRESETS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>From (for &quot;Pick dates&quot;)</span>
            <input name="from" type="date" defaultValue={sp.from ?? cur.from} className="input" />
          </label>
          <label className="field">
            <span>To</span>
            <input name="to" type="date" defaultValue={sp.to ?? cur.to} className="input" />
          </label>
          <button className="btn-navy !py-2.5">Show</button>
        </form>
      )}
    </>
  );
}

/** Which Finance tabs this role may open. */
export const financeTabs = (can: (p: "finance.view" | "pnl.view" | "expenses.record") => boolean) =>
  [
    can("finance.view") && "/admin/finance",
    can("pnl.view") && "/admin/finance/pnl",
    can("pnl.view") && "/admin/finance/profit-sharing",
    (can("pnl.view") || can("expenses.record")) && "/admin/finance/expenses",
    can("pnl.view") && "/admin/finance/reports",
  ].filter(Boolean) as string[];
