"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { proposeFxAction, proposeMarketFxAction } from "@/app/actions/finance";
import { proposeSettingsAction, proposeTableAction, proposeTableCsvAction } from "@/app/actions/rates";
import { ActionForm, Status } from "@/components/AdminControls";
import type { RateSetting } from "@/lib/types";

/**
 * Rate settings as cards (work on a phone), with search, source, effective date and a
 * "verified" tick. Saving sends a proposal; a second person approves it.
 */
export function SettingsForm({ rows, canPropose }: { rows: (RateSetting & { verifier?: string | null })[]; canPropose: boolean }) {
  const [state, action, pending] = useActionState(proposeSettingsAction, undefined);
  const [q, setQ] = useState("");
  const [onlyUnverified, setOnlyUnverified] = useState(false);
  const shown = (r: RateSetting) => (!q || `${r.label} ${r.key} ${r.unit}`.toLowerCase().includes(q.toLowerCase())) && (!onlyUnverified || (r.verify && !r.verified_at));
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} className="input !w-64 !py-2" placeholder="Search rates" aria-label="Search rates" />
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-amber" checked={onlyUnverified} onChange={(e) => setOnlyUnverified(e.target.checked)} /> Only not yet verified
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <fieldset key={r.key} className={`rounded-xl border border-line p-3 text-sm ${shown(r) ? "" : "hidden"}`} disabled={!canPropose}>
            <legend className="sr-only">{r.label}</legend>
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold">
                {r.label}
                {r.verify && (r.verified_at ? <span className="ml-1.5 rounded bg-green/15 px-1 text-[10px] font-extrabold text-green">VERIFIED</span> : <span className="ml-1.5 rounded bg-amber/25 px-1 text-[10px] font-extrabold text-[#8a5a00]">NOT VERIFIED</span>)}
              </p>
              <span className="text-xs text-ink-2">{r.unit}</span>
            </div>
            <div className="mt-2 grid grid-cols-[1fr_1fr] gap-2">
              <input name={`v_${r.key}`} type="number" step="any" defaultValue={r.value} className="input !py-1.5 text-right" aria-label={`${r.label} value`} />
              <input name={`d_${r.key}`} type="date" defaultValue={r.effective_date ?? ""} className="input !py-1.5" aria-label={`${r.label} effective date`} />
            </div>
            <input name={`s_${r.key}`} defaultValue={r.source} className="input mt-2 !py-1.5" placeholder="Source (e.g. CET 2022 tariff, Grimaldi card)" aria-label={`${r.label} source`} />
            {r.verify && (
              <label className="mt-2 flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" name={`ok_${r.key}`} defaultChecked={Boolean(r.verified_at)} className="size-4 accent-green" />
                Checked by the licensed agent or finance
                {r.verified_at && <span className="font-normal text-ink-2">({r.verifier ?? "someone"}, {r.verified_at.slice(0, 10)})</span>}
              </label>
            )}
          </fieldset>
        ))}
      </div>
      {canPropose && (
        <div className="sticky bottom-2 flex flex-col gap-2 rounded-2xl border border-line bg-white p-3 shadow-lg">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input name="reason" className="input" placeholder="Why these changes? (required)" required minLength={5} />
            <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" aria-label="Evidence (rate card, tariff page)" />
          </div>
          <Status s={state} />
          <button className="btn-primary self-start" disabled={pending}>
            {pending ? "Sending…" : "Send changes for approval"}
          </button>
        </div>
      )}
    </form>
  );
}

type Col = { key: string; label: string; type?: "number" | "text" | "date"; options?: string[]; wide?: boolean };
type Row = Record<string, string | number | null> & { id: string };

const SUPPLIER_COLS: Col[] = [
  { key: "supplier", label: "Supplier" },
  { key: "valid_until", label: "Valid until", type: "date" },
  { key: "exclusions", label: "Not included", wide: true },
];

/** Supplier rate tables as cards. Rows with an expired date or no verification are flagged. */
export function TableEditor({ table, cols, initial, supplier = true, canPropose }: { table: string; cols: Col[]; initial: Row[]; supplier?: boolean; canPropose: boolean }) {
  const all = useMemo(() => (supplier ? [...cols, ...SUPPLIER_COLS] : cols), [supplier, cols]);
  const [rows, setRows] = useState<Row[]>(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | undefined>();
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);
  const set = (i: number, k: string, v: string | null) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
    setMsg(undefined);
  };
  const visible = useMemo(() => rows.map((r, i) => [r, i] as const).filter(([r]) => !q || all.some((c) => String(r[c.key] ?? "").toLowerCase().includes(q.toLowerCase()))), [rows, q, all]);
  return (
    <div className="flex flex-col gap-3">
      <input value={q} onChange={(e) => setQ(e.target.value)} className="input !w-64 !py-2" placeholder="Search rows" aria-label="Search rows" />
      <ul className="grid gap-3 md:grid-cols-2">
        {visible.map(([r, i]) => {
          const expired = supplier && r.valid_until && String(r.valid_until) < today;
          return (
            <li key={r.id || `new-${i}`} className={`rounded-xl border p-3 ${expired ? "border-danger/50 bg-danger/5" : "border-line"}`}>
              <div className="grid grid-cols-2 gap-2">
                {all.map((c) => (
                  <label key={c.key} className={`flex flex-col gap-0.5 text-xs font-semibold text-ink-2 ${c.wide ? "col-span-2" : ""}`}>
                    {c.label}
                    {c.options ? (
                      <select className="input !py-1.5 text-sm text-ink" value={String(r[c.key] ?? "")} disabled={!canPropose} onChange={(e) => set(i, c.key, e.target.value)}>
                        {c.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className={`input !py-1.5 text-sm text-ink ${c.type === "number" ? "text-right" : ""}`}
                        type={c.type ?? "text"}
                        step="any"
                        disabled={!canPropose}
                        value={c.type === "date" ? String(r[c.key] ?? "").slice(0, 10) : String(r[c.key] ?? "")}
                        onChange={(e) => set(i, c.key, e.target.value)}
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                {supplier ? (
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input type="checkbox" className="size-4 accent-green" disabled={!canPropose} checked={Boolean(r.verified_at)} onChange={(e) => set(i, "verified_at", e.target.checked ? new Date().toISOString() : null)} />
                    Checked against a written rate card
                  </label>
                ) : (
                  <span />
                )}
                {expired && <span className="font-extrabold text-danger">EXPIRED</span>}
                {canPropose && (
                  <button type="button" className="rounded-lg px-2 py-1 font-bold text-ink-2 hover:bg-danger/10 hover:text-danger" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                    Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {canPropose && (
        <div className="flex flex-col gap-2 rounded-xl bg-mist p-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost !py-2" onClick={() => setRows((rs) => [...rs, { id: "", ...Object.fromEntries(all.map((c) => [c.key, c.options?.[0] ?? ""])), currency: "USD", verified_at: null } as Row])}>
              Add row
            </button>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className="input min-w-0 flex-1 !py-2" placeholder="Why? e.g. new Grimaldi rate card valid to 31 Jan" />
            <button type="button" className="btn-primary !py-2" disabled={pending} onClick={() => start(async () => setMsg(await proposeTableAction(table, rows, reason)))}>
              {pending ? "Sending…" : "Send for approval"}
            </button>
          </div>
          <Status s={msg} />
          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-sea">Upload many rows from a spreadsheet (CSV)</summary>
            <ActionForm action={proposeTableCsvAction} submit="Upload and send for approval" className="mt-2">
              <input type="hidden" name="table" value={table} />
              <p className="text-xs text-ink-2">
                First row must be the column names: <code>{[...cols.map((c) => c.key), ...(supplier ? ["supplier", "valid_until", "exclusions"] : [])].join(",")}</code>
              </p>
              <input name="csv" type="file" accept=".csv,text/csv" className="input !py-2 text-sm" required />
              <select name="mode" className="input" defaultValue="replace">
                <option value="replace">Replace the whole table with the file</option>
                <option value="add">Add the file&apos;s rows to the table</option>
              </select>
              <input name="reason" className="input" placeholder="Why?" required minLength={5} />
            </ActionForm>
          </details>
        </div>
      )}
    </div>
  );
}

export function FxProposeForm({ kind, label }: { kind: string; label: string }) {
  return (
    <ActionForm action={proposeFxAction} submit={`Propose ${label.replace(/^[A-Z][a-z]/, (m) => m.toLowerCase())}`} btn="btn-navy !py-2 text-sm">
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-2 gap-2">
        <input name="rate" type="number" step="any" className="input !py-1.5" placeholder={`₦ per ${kind.startsWith("customer_") ? kind.slice(9) : "US$"}`} required />
        <input name="effective_date" type="date" className="input !py-1.5" aria-label="Effective date" />
      </div>
      <input name="source" className="input !py-1.5" placeholder="Source (PAAR no., bank deal slip…)" required />
      <label className="flex flex-col gap-0.5 text-xs font-semibold text-ink-2">
        Expires (leave empty for the default)
        <input name="expires_at" type="date" className="input !py-1.5" />
      </label>
    </ActionForm>
  );
}

export function FxMarketButton() {
  const [state, action, pending] = useActionState(proposeMarketFxAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <button className="btn-ghost !py-2 text-sm" disabled={pending}>
        {pending ? "Fetching…" : "Fetch today's market rate as the supplier rate"}
      </button>
      <Status s={state} />
    </form>
  );
}
