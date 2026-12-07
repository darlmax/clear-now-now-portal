"use client";
import { useState, useTransition } from "react";
import { saveConfigAction } from "@/app/actions/settings";
import { Status } from "@/components/AdminControls";
import type { ConfigShape } from "@/lib/settings";
import type { Gate, StageDef } from "@/lib/stages";
import type { Service } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;

function useSave<K extends keyof ConfigShape>(key: K) {
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  return { msg, pending, save: (v: ConfigShape[K]) => start(async () => setMsg(await saveConfigAction(key, v))) };
}

function SaveBar({ msg, pending, onSave, disabled }: { msg: R; pending: boolean; onSave: () => void; disabled: boolean }) {
  if (disabled) return <p className="text-xs text-ink-2">Only the owner can change this.</p>;
  return (
    <div className="flex flex-col gap-2">
      <Status s={msg} />
      <button type="button" className="btn-primary self-start !py-2" disabled={pending} onClick={onSave}>
        {pending ? "Saving…" : "Save"}
      </button>
    </div>
  );
}

const pretty = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const flag = (v: string) => (v.includes("[to confirm]") ? "border-amber bg-amber/5" : "");

/** Flat text fields (company details, insurance). Lines still holding "[to confirm]" are highlighted. */
export function TextFields<K extends "company" | "insurance">({ k, value, labels, readOnly }: { k: K; value: ConfigShape[K]; labels: Record<string, string>; readOnly: boolean }) {
  const [v, setV] = useState<Record<string, string>>(value as unknown as Record<string, string>);
  const { msg, pending, save } = useSave(k);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.keys(v).map((f) => (
          <label key={f} className="field">
            {labels[f] ?? pretty(f)}
            <input className={`input ${flag(v[f])}`} value={v[f]} readOnly={readOnly} onChange={(e) => setV({ ...v, [f]: e.target.value })} />
          </label>
        ))}
      </div>
      <SaveBar msg={msg} pending={pending} disabled={readOnly} onSave={() => save(v as unknown as ConfigShape[K])} />
    </div>
  );
}

export function PoliciesEditor({ value, readOnly }: { value: ConfigShape["policies"]; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const { msg, pending, save } = useSave("policies");
  const texts = Object.keys(v).filter((f) => f !== "retention_days") as Exclude<keyof typeof v, "retention_days">[];
  return (
    <div className="flex flex-col gap-3">
      {texts.map((f) => (
        <label key={f} className="field">
          {pretty(f)}
          <textarea className={`input ${flag(v[f])}`} rows={3} value={v[f]} readOnly={readOnly} onChange={(e) => setV({ ...v, [f]: e.target.value })} />
        </label>
      ))}
      <label className="field max-w-xs">
        Keep ID and tax documents of finished files for (days)
        <input type="number" min={30} className="input" value={v.retention_days} readOnly={readOnly} onChange={(e) => setV({ ...v, retention_days: Number(e.target.value) })} />
      </label>
      <SaveBar msg={msg} pending={pending} disabled={readOnly} onSave={() => save(v)} />
    </div>
  );
}

export function ServicesEditor({ value, labels, readOnly }: { value: ConfigShape["services"]; labels: Record<string, string>; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const { msg, pending, save } = useSave("services");
  const set = (s: Service, part: "included" | "excluded", text: string) => setV({ ...v, [s]: { ...v[s], [part]: text.split("\n") } });
  return (
    <div className="flex flex-col gap-4">
      {(Object.keys(v) as Service[]).map((s) => (
        <fieldset key={s} className="rounded-xl border border-line p-3">
          <legend className="px-1 font-bold">{labels[s]}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {(["included", "excluded"] as const).map((part) => (
              <label key={part} className="field">
                {part === "included" ? "Included (one per line)" : "Not included (one per line)"}
                <textarea className="input" rows={6} readOnly={readOnly} value={v[s][part].join("\n")} onChange={(e) => set(s, part, e.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <SaveBar msg={msg} pending={pending} disabled={readOnly} onSave={() => save(Object.fromEntries(Object.entries(v).map(([k, b]) => [k, { included: b.included.map((x) => x.trim()).filter(Boolean), excluded: b.excluded.map((x) => x.trim()).filter(Boolean) }])) as ConfigShape["services"])} />
    </div>
  );
}

export function PortTimesEditor({ value, readOnly }: { value: ConfigShape["port_times"]; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const [terms, setTerms] = useState(Object.entries(value.terminals).map(([n, d]) => `${n}: ${d}`).join("\n"));
  const { msg, pending, save } = useSave("port_times");
  return (
    <div className="flex flex-col gap-3">
      <label className="field">
        Terminals and their free days before storage (one per line, &quot;Name: days&quot;)
        <textarea className="input font-mono text-sm" rows={5} readOnly={readOnly} value={terms} onChange={(e) => setTerms(e.target.value)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          Shipping-line free days (demurrage)
          <input type="number" min={0} className="input" readOnly={readOnly} value={v.line_free_days} onChange={(e) => setV({ ...v, line_free_days: Number(e.target.value) })} />
        </label>
        <label className="field">
          Empty-container return days (detention)
          <input type="number" min={0} className="input" readOnly={readOnly} value={v.detention_free_days} onChange={(e) => setV({ ...v, detention_free_days: Number(e.target.value) })} />
        </label>
        <label className="field">
          Customs overtime-cargo period (days)
          <input type="number" min={0} className="input" readOnly={readOnly} value={v.overtime_days} onChange={(e) => setV({ ...v, overtime_days: Number(e.target.value) })} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-green" disabled={readOnly} checked={v.confirmed} onChange={(e) => setV({ ...v, confirmed: e.target.checked })} />
        The licensed agent has confirmed these figures (until then clients see them as estimates)
      </label>
      <SaveBar
        msg={msg}
        pending={pending}
        disabled={readOnly}
        onSave={() => {
          const terminals: Record<string, number> = {};
          for (const line of terms.split("\n")) {
            const m = line.match(/^(.+?):\s*(\d+)\s*$/);
            if (m) terminals[m[1].trim()] = Number(m[2]);
          }
          save({ ...v, terminals });
        }}
      />
    </div>
  );
}

export function SailingsEditor({ sailings, note, readOnly }: { sailings: ConfigShape["sailings"]; note: string; readOnly: boolean }) {
  const [rows, setRows] = useState(sailings);
  const [n, setN] = useState(note);
  const a = useSave("sailings");
  const b = useSave("consolidation_note");
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={i} className="grid gap-2 sm:grid-cols-[1fr_160px_1.4fr_auto]">
            <input className="input" readOnly={readOnly} value={r.port} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, port: e.target.value } : x)))} aria-label="US port" />
            <input type="date" className="input" readOnly={readOnly} value={r.next_sailing} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, next_sailing: e.target.value } : x)))} aria-label="Next sailing" />
            <input className="input" readOnly={readOnly} value={r.note} placeholder="Carrier, cut-off…" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} aria-label="Note" />
            {!readOnly && (
              <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <button type="button" className="btn-ghost self-start !py-2 text-sm" onClick={() => setRows([...rows, { port: "", next_sailing: "", note: "" }])}>
          Add port
        </button>
      )}
      <SaveBar msg={a.msg} pending={a.pending} disabled={readOnly} onSave={() => a.save(rows.filter((r) => r.port.trim()))} />
      <label className="field mt-2">
        Container consolidation note (shown on container quotes)
        <textarea className="input" rows={3} readOnly={readOnly} value={n} onChange={(e) => setN(e.target.value)} />
      </label>
      <SaveBar msg={b.msg} pending={b.pending} disabled={readOnly} onSave={() => b.save(n)} />
    </div>
  );
}

/** Per service: which payments, documents and review must be in before each stage can complete. */
export function GatesEditor({
  value,
  services,
  readOnly,
}: {
  value: ConfigShape["stage_gates"];
  services: { service: Service; label: string; stages: StageDef[]; defaults: Record<string, Gate>; docKinds: { kind: string; label: string }[] }[];
  readOnly: boolean;
}) {
  const [v, setV] = useState(value);
  const [svc, setSvc] = useState<Service>(services[0].service);
  const { msg, pending, save } = useSave("stage_gates");
  const cur = services.find((s) => s.service === svc)!;
  const gate = (key: string): Gate => (v[svc] as Record<string, Gate> | undefined)?.[key] ?? cur.defaults[key] ?? { pay: [], docs: [], review: false };
  const setGate = (key: string, g: Gate) => setV({ ...v, [svc]: { ...((v[svc] as Record<string, Gate>) ?? {}), [key]: g } });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {services.map((s) => (
          <button key={s.service} type="button" onClick={() => setSvc(s.service)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${svc === s.service ? "bg-navy text-white" : "bg-mist"}`}>
            {s.label}
          </button>
        ))}
      </div>
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {cur.stages.map((st) => {
          const g = gate(st.key);
          return (
            <li key={st.key} className="grid gap-2 p-3 text-sm md:grid-cols-[1.2fr_1fr_1.4fr_auto]">
              <span className="font-bold">
                {st.no}. {st.title}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {([1, 2, 3, 4] as const).map((p) => (
                  <label key={p} className="flex items-center gap-1 text-xs font-semibold">
                    <input type="checkbox" className="accent-green" disabled={readOnly} checked={g.pay.includes(p)} onChange={(e) => setGate(st.key, { ...g, pay: e.target.checked ? [...g.pay, p].sort() : g.pay.filter((x) => x !== p) })} />
                    Pay {p}
                  </label>
                ))}
              </span>
              <span className="flex flex-wrap gap-2">
                {cur.docKinds.map((d) => (
                  <label key={d.kind} className="flex items-center gap-1 text-xs" title={d.label}>
                    <input type="checkbox" className="accent-green" disabled={readOnly} checked={g.docs.includes(d.kind)} onChange={(e) => setGate(st.key, { ...g, docs: e.target.checked ? [...g.docs, d.kind] : g.docs.filter((x) => x !== d.kind) })} />
                    {d.kind}
                  </label>
                ))}
              </span>
              <label className="flex items-center gap-1 text-xs font-semibold">
                <input type="checkbox" className="accent-green" disabled={readOnly} checked={g.review} onChange={(e) => setGate(st.key, { ...g, review: e.target.checked })} />
                Review cleared
              </label>
            </li>
          );
        })}
      </ul>
      <SaveBar msg={msg} pending={pending} disabled={readOnly} onSave={() => save(v)} />
    </div>
  );
}

export function TestimonialsEditor({ value, readOnly }: { value: ConfigShape["testimonials"]; readOnly: boolean }) {
  const [rows, setRows] = useState(value);
  const { msg, pending, save } = useSave("testimonials");
  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 && <p className="text-sm text-ink-2">None yet. The homepage section stays hidden until you add one.</p>}
      {rows.map((t, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_1fr_auto]">
          <input className="input" placeholder="Client name (with permission)" readOnly={readOnly} value={t.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <input className="input" placeholder="e.g. 2019 Lexus RX, Lekki" readOnly={readOnly} value={t.detail} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)))} />
          {!readOnly && (
            <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
              Remove
            </button>
          )}
          <textarea className="input sm:col-span-3" rows={2} placeholder="Their words" readOnly={readOnly} value={t.quote} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, quote: e.target.value } : x)))} />
        </div>
      ))}
      {!readOnly && (
        <button type="button" className="btn-ghost self-start !py-2 text-sm" onClick={() => setRows([...rows, { name: "", detail: "", quote: "" }])}>
          Add a review
        </button>
      )}
      <SaveBar msg={msg} pending={pending} disabled={readOnly} onSave={() => save(rows.filter((r) => r.name.trim() && r.quote.trim()))} />
    </div>
  );
}
