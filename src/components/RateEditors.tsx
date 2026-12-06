"use client";
import { useActionState, useState, useTransition } from "react";
import { fetchFxAction, saveSettingsAction, saveTableAction } from "@/app/actions/admin";
import type { RateSetting } from "@/lib/types";

export function SettingsForm({ rows }: { rows: RateSetting[] }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
        {rows.map((r) => (
          <label key={r.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 text-sm">
            <span className="min-w-[12rem] flex-1">
              {r.label}
              {r.verify && <span className="ml-1.5 rounded bg-amber/25 px-1 text-[10px] font-extrabold text-[#8a5a00]">VERIFY</span>}
            </span>
            <input name={r.key} type="number" step="any" defaultValue={r.value} className="input w-32 !py-1.5 text-right" />
            <span className="w-28 text-xs text-ink-2">{r.unit}</span>
          </label>
        ))}
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm font-semibold text-green">{state.ok}</p>}
      <button className="btn-primary self-start" disabled={pending}>
        {pending ? "Saving…" : "Save rates"}
      </button>
    </form>
  );
}

type Col = { key: string; label: string; type?: "number" | "text" | "date"; options?: string[]; width?: string };
type Row = Record<string, string | number | null> & { id: string };

export function TableEditor({ table, cols, initial }: { table: string; cols: Col[]; initial: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | undefined>();
  const [pending, start] = useTransition();
  const set = (i: number, k: string, v: string) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
    setMsg(undefined);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-2">
              {cols.map((c) => (
                <th key={c.key} className="px-1 py-1.5 font-bold" style={{ width: c.width }}>
                  {c.label}
                </th>
              ))}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id || i}>
                {cols.map((c) => (
                  <td key={c.key} className="px-1 py-1">
                    {c.options ? (
                      <select className="input !py-1.5" value={String(r[c.key] ?? "")} onChange={(e) => set(i, c.key, e.target.value)}>
                        {c.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className={`input !py-1.5 ${c.type === "number" ? "text-right" : ""}`}
                        type={c.type ?? "text"}
                        step="any"
                        value={c.type === "date" ? String(r[c.key] ?? "").slice(0, 10) : String(r[c.key] ?? "")}
                        onChange={(e) => set(i, c.key, e.target.value)}
                      />
                    )}
                  </td>
                ))}
                <td className="px-1">
                  <button type="button" aria-label="Remove row" className="rounded-lg px-2 py-1 text-ink-2 hover:bg-danger/10 hover:text-danger" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-ghost !py-2" onClick={() => setRows((rs) => [...rs, { id: "", ...Object.fromEntries(cols.map((c) => [c.key, c.options?.[0] ?? ""])) } as Row])}>
          Add row
        </button>
        <button type="button" className="btn-primary !py-2" disabled={pending} onClick={() => start(async () => setMsg(await saveTableAction(table, rows)))}>
          {pending ? "Saving…" : "Save table"}
        </button>
        {msg?.error && <span className="text-sm text-danger">{msg.error}</span>}
        {msg?.ok && <span className="text-sm font-semibold text-green">{msg.ok}</span>}
      </div>
    </div>
  );
}

export function FxFetchButton() {
  const [state, action, pending] = useActionState(fetchFxAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button className="btn-ghost !py-2 text-sm" disabled={pending}>
        {pending ? "Fetching…" : "Use today's market exchange rate"}
      </button>
      {state?.error && <span className="text-sm text-danger">{state.error}</span>}
      {state?.ok && <span className="text-sm font-semibold text-green">{state.ok}</span>}
    </form>
  );
}
