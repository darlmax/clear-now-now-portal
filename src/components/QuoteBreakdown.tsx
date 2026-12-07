import { foreignOf, foreignTotals, money, rateText } from "@/lib/currency";
import { ngn, ngnShort } from "@/lib/format";
import { paymentSchedule } from "@/lib/quote";
import { payStagesFor, type PayStageInfo } from "@/lib/stages";
import type { FxSnapshot, PayStage, QuoteLine, Service } from "@/lib/types";
import { QUOTE_DEFAULT } from "@/lib/content-defaults";

const GROUPS: { key: QuoteLine["group"]; label: string }[] = [
  { key: "shipping", label: "Shipping" },
  { key: "clearing", label: "Clearing (duty, port, agent)" },
  { key: "delivery", label: "Delivery" },
  { key: "fee", label: "Our fee" },
];

const BASIS: Record<QuoteLine["basis"], string> = {
  held: "Held",
  estimate: "Estimate",
  fixed: "Fixed",
};

/** Default small print; the live wording comes from Staff > Wording and is passed in as `disclaimers`. */
export const DISCLAIMERS = QUOTE_DEFAULT.disclaimers;

export function QuoteBreakdown({
  lines,
  total,
  low,
  high,
  fx,
  expires,
  service,
  indicative = false,
  warnings = [],
  review = [],
  fxSnap,
  version,
  disclaimers = DISCLAIMERS,
  payNames,
  fxDate,
}: {
  lines: QuoteLine[];
  total: number;
  low: number;
  high: number;
  fx: number;
  expires: string;
  service?: Service;
  indicative?: boolean;
  warnings?: string[];
  review?: string[];
  fxSnap?: FxSnapshot | null;
  version?: string | null;
  disclaimers?: string[];
  /** Payment names as edited in Staff > Wording (client components can't read the saved wording themselves). */
  payNames?: Record<PayStage, PayStageInfo>;
  /** When the exchange rate on this quote was taken, e.g. "8 Dec 2026". */
  fxDate?: string;
}) {
  const usdRate = fxSnap?.customer || fx || undefined;
  const abroad = foreignTotals(lines, usdRate);
  const schedule = service ? paymentSchedule(lines, service) : [];
  const names = payNames ?? (service ? payStagesFor(service) : null);
  return (
    <div className="flex flex-col gap-5">
      {indicative && (
        <div className="rounded-2xl border border-amber bg-amber/15 p-4 text-sm">
          <p className="font-extrabold">Indicative estimate, not a firm price</p>
          <p className="mt-1">Some rates behind this figure are still being confirmed. We will confirm a firm price at stage 3 before you pay anything beyond the booking bill.</p>
          {warnings.length > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer text-xs font-bold">Which rates</summary>
              <ul className="mt-1 list-disc pl-5 text-xs">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {review.length > 0 && (
        <div className="rounded-2xl border border-sea/40 bg-sea/5 p-4 text-sm">
          <p className="font-extrabold">Our licensed agent will check this car first</p>
          <ul className="mt-1 list-disc pl-5">
            {review.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-ink-2">You can still book. Nothing is charged beyond the booking bill until the check is done.</p>
        </div>
      )}
      <div className="rounded-2xl bg-navy p-5 text-white">
        <p className="label-muted !text-white/60">{indicative ? "Indicative total" : "Estimated total"}</p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{ngnShort(total)}</p>
        <p className="mt-1 text-sm text-white/75">
          {ngn(total)}
          {low !== high && (
            <>
              {" "}
              · likely {ngnShort(low)} to {ngnShort(high)}
            </>
          )}
        </p>
        {abroad.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {abroad.map((f) => (
              <div key={f.cur} className="rounded-xl bg-white/10 px-3 py-2">
                <p className="text-[11px] font-bold tracking-wider text-white/60 uppercase">Charges priced in {f.cur === "USD" ? "US dollars" : f.cur}</p>
                <p className="text-xl font-extrabold">
                  {money(f.amt, f.cur)} <span className="text-sm font-semibold text-white/70">= {ngn(f.ngn)}</span>
                </p>
                <p className="text-xs text-white/70">
                  At our rate of {rateText(f.rate, f.cur)}
                  {fxDate ? ` on ${fxDate}` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-sm text-white/75">
          {fxSnap ? (
            <>
              Customs rate for duty {rateText(fxSnap.customs)} · our rate {rateText(fxSnap.customer)}
            </>
          ) : (
            <>{rateText(fx)}</>
          )}{" "}
          · held until {expires}
        </p>
        {version && <p className="mt-1 text-[11px] text-white/50">Rate version {version}</p>}
      </div>

      {schedule.length > 0 && names && (
        <section className="card p-4">
          <h3 className="text-sm font-extrabold">When you pay</h3>
          <ol className="mt-2 flex flex-col gap-1.5 text-sm">
            {schedule.map((x) => (
              <li key={x.pay} className="flex items-start justify-between gap-3">
                <span>
                  <b>{names[x.pay].title}</b>
                  <span className="block text-xs text-ink-2">{names[x.pay].covers}</span>
                </span>
                <span className="text-right whitespace-nowrap">
                  <b>{ngn(x.amount)}</b>
                  {foreignTotals(lines.filter((l) => l.pay === x.pay), usdRate).map((f) => (
                    <span key={f.cur} className="block text-xs text-ink-2">
                      includes {money(f.amt, f.cur)}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-extrabold">
            <span>Total estimated payments</span>
            <span>{ngn(schedule.reduce((a, x) => a + x.amount, 0))}</span>
          </p>
          <p className="mt-2 text-xs text-ink-2">Payment 2 is the exact duty on your PAAR, which may differ from this estimate. You only pay each bill when that stage is reached.</p>
        </section>
      )}

      <div className="flex flex-col gap-4">
        {GROUPS.map((g) => {
          const ls = lines.filter((l) => l.group === g.key);
          if (!ls.length) return null;
          return (
            <section key={g.key} className="card overflow-hidden">
              <header className="flex items-center justify-between bg-mist px-4 py-2.5">
                <h3 className="text-sm font-extrabold">{g.label}</h3>
                <span className="text-right text-sm font-extrabold">
                  {foreignTotals(ls, usdRate).map((f) => (
                    <span key={f.cur} className="mr-2 text-xs font-bold text-ink-2">
                      incl. {money(f.amt, f.cur)}
                    </span>
                  ))}
                  {ngn(ls.reduce((a, l) => a + l.ngn, 0))}
                </span>
              </header>
              <ul className="divide-y divide-line">
                {ls.map((l) => (
                  <li key={l.key} className="flex items-start gap-3 px-4 py-3 text-sm">
                    <div className="flex-1">
                      <p className="font-semibold">{l.label}</p>
                      {l.detail && <p className="mt-0.5 text-xs text-ink-2">{l.detail}</p>}
                      <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <span className={`rounded px-1.5 py-0.5 ${l.basis === "estimate" ? "bg-amber/20 text-[#8a5a00]" : "bg-green/10 text-green"}`}>{BASIS[l.basis]}</span>
                        <span className="rounded bg-mist px-1.5 py-0.5 text-ink-2">{l.pay === "1+4" ? "Pay 1 + 4" : `Pay ${l.pay}`}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      {(() => {
                        const f = foreignOf(l, usdRate);
                        return f ? (
                          <>
                            <p className="font-extrabold">{money(f.amt, f.cur)}</p>
                            <p className="text-xs font-bold">= {ngn(l.ngn)}</p>
                            <p className="text-[11px] text-ink-2">at {rateText(f.rate, f.cur)}</p>
                          </>
                        ) : (
                          <p className="font-bold">{ngn(l.ngn)}</p>
                        );
                      })()}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <details className="card px-4 py-3 text-sm">
        <summary className="cursor-pointer font-bold">What this price means</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
          {disclaimers.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
