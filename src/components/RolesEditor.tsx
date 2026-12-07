"use client";
import { useMemo, useState, useTransition } from "react";
import { saveRolesAction } from "@/app/actions/roles";
import { Status } from "@/components/AdminControls";
import type { Level, Perm, RoleOverrides } from "@/lib/roles";

type R = { error?: string; ok?: string } | undefined;
type Row = { key: string; label: string; note: string; perms: Perm[]; builtIn: boolean; holders: number; defaults?: Perm[] };

const slug = (s: string) =>
  "r_" +
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 14);

/**
 * Modules down the side, roles across the top: tick what each role can see and do.
 * Owner always has everything and isn't shown as editable.
 */
export function RolesEditor({
  roles,
  modules,
  levels,
  permText,
  ownerOnly,
}: {
  roles: Row[];
  modules: { key: string; label: string; perms: [Perm, Level][] }[];
  levels: Record<Level, string>;
  permText: Record<string, string>;
  ownerOnly: Perm[];
}) {
  const [rows, setRows] = useState(roles);
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  const [newName, setNewName] = useState("");
  const [copyFrom, setCopyFrom] = useState("support");
  const editable = rows.filter((r) => r.key !== "owner");

  const toggle = (key: string, p: Perm) => setRows(rows.map((r) => (r.key !== key ? r : { ...r, perms: r.perms.includes(p) ? r.perms.filter((x) => x !== p) : [...r.perms, p] })));
  const setModule = (key: string, perms: Perm[], on: boolean) =>
    setRows(rows.map((r) => (r.key !== key ? r : { ...r, perms: on ? [...new Set([...r.perms, ...perms])] : r.perms.filter((x) => !perms.includes(x)) })));
  const patch = (key: string, v: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...v } : r)));

  const payload = useMemo(() => {
    const o: RoleOverrides = {};
    for (const r of editable) o[r.key] = { label: r.label, note: r.note, perms: r.perms };
    return o;
  }, [editable]);

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    let key = slug(name);
    if (key === "r_") key = "r_role";
    while (rows.some((r) => r.key === key)) key = key.slice(0, 14) + Math.floor(Math.random() * 9);
    const from = rows.find((r) => r.key === copyFrom);
    setRows([...rows, { key, label: name, note: "", perms: from ? from.perms.filter((p) => !ownerOnly.includes(p)) : [], builtIn: false, holders: 0 }]);
    setNewName("");
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="sticky top-0 bg-mist">
            <tr>
              <th className="p-3 text-left">Module and permission</th>
              <th className="p-3 text-center">Owner</th>
              {editable.map((r) => (
                <th key={r.key} className="p-3 text-center">
                  {r.label || r.key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map((m) => (
              <ModuleRows key={m.key} m={m} rows={editable} levels={levels} permText={permText} ownerOnly={ownerOnly} toggle={toggle} setModule={setModule} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {editable.map((r) => (
          <div key={r.key} className="rounded-xl border border-line p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold">{r.builtIn ? `Built-in role` : "Added role"}</p>
              <span className="text-xs text-ink-2">
                {r.holders} staff · {r.perms.length} permissions
              </span>
            </div>
            <label className="field mt-2">
              Name
              <input className="input" value={r.label} onChange={(e) => patch(r.key, { label: e.target.value })} />
            </label>
            <label className="field mt-2">
              What this role is for
              <input className="input" value={r.note} onChange={(e) => patch(r.key, { note: e.target.value })} />
            </label>
            <div className="mt-2 flex gap-3 text-xs font-bold">
              {r.builtIn && r.defaults && (
                <button type="button" className="text-sea" onClick={() => patch(r.key, { perms: r.defaults! })}>
                  Back to the original permissions
                </button>
              )}
              {!r.builtIn &&
                (r.holders > 0 ? (
                  <span className="text-ink-2">Move its staff to another role before removing it</span>
                ) : (
                  <button type="button" className="text-danger" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>
                    Remove this role
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-line p-3">
        <label className="field grow">
          Add a role
          <input className="input" placeholder="e.g. Warehouse supervisor" value={newName} onChange={(e) => setNewName(e.target.value)} />
        </label>
        <label className="field">
          Start from
          <select className="input" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
            <option value="">No permissions</option>
            {rows.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-ghost !py-2" onClick={add}>
          + Add
        </button>
      </div>

      <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/95 p-2 shadow-sm">
        <button type="button" className="btn-primary !py-2" disabled={pending} onClick={() => start(async () => setMsg(await saveRolesAction(payload)))}>
          {pending ? "Saving…" : "Save roles"}
        </button>
        <Status s={msg} />
      </div>
    </div>
  );
}

function ModuleRows({
  m,
  rows,
  levels,
  permText,
  ownerOnly,
  toggle,
  setModule,
}: {
  m: { key: string; label: string; perms: [Perm, Level][] };
  rows: Row[];
  levels: Record<Level, string>;
  permText: Record<string, string>;
  ownerOnly: Perm[];
  toggle: (key: string, p: Perm) => void;
  setModule: (key: string, perms: Perm[], on: boolean) => void;
}) {
  const grantable = m.perms.map(([p]) => p).filter((p) => !ownerOnly.includes(p));
  return (
    <>
      <tr className="border-t border-line bg-mist/50">
        <td className="p-3 font-extrabold">{m.label}</td>
        <td className="p-3 text-center text-xs text-ink-2">All</td>
        {rows.map((r) => {
          const n = grantable.filter((p) => r.perms.includes(p)).length;
          return (
            <td key={r.key} className="p-3 text-center">
              {grantable.length > 0 && (
                <button type="button" className="text-xs font-bold text-sea" onClick={() => setModule(r.key, grantable, n < grantable.length)} title={n < grantable.length ? "Give this role the whole module" : "Take the whole module away"}>
                  {n === 0 ? "No access" : n === grantable.length ? "Full" : `${n} of ${grantable.length}`}
                </button>
              )}
            </td>
          );
        })}
      </tr>
      {m.perms.map(([p, lvl]) => (
        <tr key={p} className="border-t border-line/60">
          <td className="p-3 pl-6">
            <span className="mr-2 rounded bg-mist px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-ink-2 uppercase">{levels[lvl]}</span>
            {permText[p]}
          </td>
          <td className="p-3 text-center text-green">✓</td>
          {rows.map((r) => (
            <td key={r.key} className="p-3 text-center">
              {ownerOnly.includes(p) ? (
                <span className="text-xs text-ink-2">Owner only</span>
              ) : (
                <input type="checkbox" className="size-4 accent-green" aria-label={`${r.label}: ${permText[p]}`} checked={r.perms.includes(p)} onChange={() => toggle(r.key, p)} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
