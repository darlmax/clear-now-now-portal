"use client";
import { useState, useTransition } from "react";
import { saveProfitShareAction } from "@/app/actions/pnl";
import { Status } from "@/components/AdminControls";
import type { Partner, ProfitShare } from "@/lib/settings";

type R = { error?: string; ok?: string } | undefined;
const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

/** Owner's settings for the profit share, with a live preview of the split on this period's net profit. */
export function ProfitShareEditor({ value, net }: { value: ProfitShare; net: number }) {
  const [v, setV] = useState<ProfitShare>(value);
  const [msg, setMsg] = useState<R>();
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 7));
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const total = Math.round(v.partners.reduce((a, p) => a + (Number(p.pct) || 0), 0) * 100) / 100;
  const setP = (i: number, patch: Partial<Partner>) =>
    setV({
      ...v,
      partners: v.partners.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    });
  const base = Math.max(0, net);
  const tax = (base * (Number(v.tax_pct) || 0)) / 100;
  const kept = ((base - tax) * (Number(v.retain_pct) || 0)) / 100;
  const pool = base - tax - kept;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          <span>Set aside for tax (% of net profit)</span>
          <input className="input" type="number" min={0} max={100} step="0.5" value={v.tax_pct} onChange={(e) => setV({ ...v, tax_pct: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>Kept in the business to run it (% of profit after tax)</span>
          <input className="input" type="number" min={0} max={100} step="0.5" value={v.retain_pct} onChange={(e) => setV({ ...v, retain_pct: Number(e.target.value) })} />
        </label>
      </div>
      <div>
        <p className="text-sm font-bold">Partners and their share of what is left for partners</p>
        <div className="mt-2 flex flex-col gap-2">
          {v.partners.map((p, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-center gap-2">
              <input className="input" placeholder="Partner name" aria-label="Partner name" value={p.name} onChange={(e) => setP(i, { name: e.target.value })} />
              <label className="relative">
                <input
                  className="input pr-7 text-right"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  aria-label={`${p.name || "Partner"} share in %`}
                  value={p.pct}
                  onChange={(e) => setP(i, { pct: Number(e.target.value) })}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-2">%</span>
              </label>
              <button
                type="button"
                className="rounded-lg px-2 py-2 text-sm font-bold text-danger hover:bg-danger/10"
                onClick={() => setV({ ...v, partners: v.partners.filter((_, j) => j !== i) })}
                aria-label={`Remove ${p.name || "partner"}`}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn-ghost !py-1.5 text-sm"
            onClick={() =>
              setV({
                ...v,
                partners: [...v.partners, { name: "", pct: 0, note: "" }],
              })
            }
          >
            + Add partner
          </button>
          <p className={`text-sm font-bold ${total === 100 ? "text-green" : "text-danger"}`}>
            Partners add up to {total}%{total === 100 ? " ✓" : " (must be 100%)"}
          </p>
        </div>
      </div>
      <div className="rounded-xl bg-mist p-3 text-sm">
        <p className="font-bold">With this period&apos;s net profit of {naira(net)}:</p>
        {net <= 0 ? (
          <p className="mt-1 text-ink-2">There is no profit to share for this period.</p>
        ) : (
          <ul className="mt-1 grid gap-0.5">
            {tax > 0 && <li>Tax set aside: {naira(tax)}</li>}
            <li>Kept in the business: {naira(kept)}</li>
            {v.partners.map((p, i) => (
              <li key={i}>
                {p.name || "Partner"}: {naira((pool * (Number(p.pct) || 0)) / 100)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          <span>Applies from (month)</span>
          <input className="input" type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span>Reason (shown to the other founder)</span>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </div>
      <p className="text-xs text-ink-2">Earlier months keep the split that applied then. A change needs both founders and can&apos;t start in a month that is already closed.</p>
      <Status s={msg} />
      <button type="button" className="btn-primary self-start !py-2" disabled={pending} onClick={() => start(async () => setMsg(await saveProfitShareAction({ ...v, effective_from: from, reason })))}>
        {pending ? "Sending…" : "Propose this profit share"}
      </button>
    </div>
  );
}
