import { ngn, ngnShort, usd } from "@/lib/format";
import type { QuoteLine } from "@/lib/types";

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

export const DISCLAIMERS = [
  "This is an estimate. Customs duty, levies and VAT are set by Nigeria Customs on the PAAR, and that figure is final.",
  "Naira amounts use today's Customs exchange rate and will change with it.",
  "Customs may value the car above the price you paid.",
  "Storage, demurrage and charges from a Customs query or late payment are extra.",
  "Freight and US costs are held until the date shown, subject to space on the sailing.",
  "Clearing is done under a Customs licensed agent, named in your agreement.",
];

export function QuoteBreakdown({
  lines,
  total,
  low,
  high,
  fx,
  expires,
}: {
  lines: QuoteLine[];
  total: number;
  low: number;
  high: number;
  fx: number;
  expires: string;
}) {
  const usTotal = lines.reduce((a, l) => a + (l.usd ?? 0), 0);
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl bg-navy p-5 text-white">
        <p className="label-muted !text-white/60">Estimated total</p>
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
        <p className="mt-3 text-sm text-white/75">
          US costs {usd(usTotal)} · ₦{fx.toLocaleString("en-NG")} per US$ · held until {expires}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {GROUPS.map((g) => {
          const ls = lines.filter((l) => l.group === g.key);
          if (!ls.length) return null;
          return (
            <section key={g.key} className="card overflow-hidden">
              <header className="flex items-center justify-between bg-mist px-4 py-2.5">
                <h3 className="text-sm font-extrabold">{g.label}</h3>
                <span className="text-sm font-extrabold">{ngn(ls.reduce((a, l) => a + l.ngn, 0))}</span>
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
                      <p className="font-bold">{ngn(l.ngn)}</p>
                      {l.usd != null && <p className="text-xs text-ink-2">{usd(l.usd)}</p>}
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
          {DISCLAIMERS.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
