"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { sendFirmQuoteAction } from "@/app/actions/admin";
import { testMessageAction } from "@/app/actions/admin-system";
import { decideApprovalAction } from "@/app/actions/finance";
import type { QuoteLine } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
type Action = (state: R, fd: FormData) => Promise<R>;

export function Status({ s }: { s: R }) {
  if (s?.error) return <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{s.error}</p>;
  if (s?.ok) return <p className="rounded-lg bg-green/10 px-3 py-2 text-sm font-semibold text-green" role="status">{s.ok}</p>;
  return null;
}

/**
 * Any staff form: posts to a server action, shows the error or the confirmation clearly,
 * and clears itself after a success. Inputs are passed as children.
 */
export function ActionForm({
  action,
  submit,
  children,
  className = "",
  btn = "btn-navy !py-2.5",
  confirm,
}: {
  action: Action;
  submit: string;
  children: React.ReactNode;
  className?: string;
  btn?: string;
  confirm?: string;
}) {
  const [state, act, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form
      ref={ref}
      action={act}
      className={`flex flex-col gap-2.5 ${className}`}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <Status s={state} />
      <button className={btn} disabled={pending}>
        {pending ? "Saving…" : submit}
      </button>
    </form>
  );
}

/** "Override the gate" section: only shown to roles that may override, and needs a written reason. */
export function OverrideToggle({ unmet }: { unmet: string[] }) {
  const [on, setOn] = useState(false);
  if (!unmet.length) return null;
  return (
    <div className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">
      <label className="flex items-start gap-2 font-semibold">
        <input type="checkbox" name="override" className="mt-0.5 size-4 accent-danger" checked={on} onChange={(e) => setOn(e.target.checked)} />
        Authorised exception: complete this stage anyway
      </label>
      {on && (
        <label className="field mt-2">
          Reason (recorded in the audit log and shown to the owner)
          <textarea name="override_reason" className="input" rows={2} required minLength={10} />
        </label>
      )}
    </div>
  );
}

export function TestMessageForm({ defaultPhone, defaultEmail }: { defaultPhone: string; defaultEmail: string }) {
  const [state, action, pending] = useActionState(testMessageAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
        <select
          name="channel"
          className="input"
          defaultValue="email"
          onChange={(e) => {
            const to = e.currentTarget.form?.elements.namedItem("to") as HTMLInputElement | null;
            if (to) to.value = e.currentTarget.value === "email" ? defaultEmail : defaultPhone;
          }}
        >
          <option value="email">Email</option>
          <option value="sms">SMS</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
        <input name="to" className="input" defaultValue={defaultEmail} placeholder="Email or phone" required />
        <button className="btn-navy !py-2.5" disabled={pending}>
          {pending ? "Sending…" : "Send test"}
        </button>
      </div>
      <Status s={state} />
    </form>
  );
}

export function FirmQuoteForm({ shipmentId, lines, total, threshold, current, blocked }: { shipmentId: string; lines: QuoteLine[]; total: number; threshold: number; current: Record<string, number> | null; blocked: string[] }) {
  const [state, action, pending] = useActionState(sendFirmQuoteAction, undefined);
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((l) => [l.key, current?.[l.key] ?? l.ngn])));
  const newTotal = Object.values(vals).reduce((a, b) => a + (Number(b) || 0), 0);
  const pct = total ? ((newTotal - total) / total) * 100 : 0;
  const needsOk = Math.abs(pct) > threshold;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      {blocked.length > 0 && (
        <div className="rounded-lg bg-amber/15 px-3 py-2 text-sm">
          <b>Can&apos;t send a firm quote yet:</b>
          <ul className="list-disc pl-5">
            {blocked.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}
      <ul className="flex flex-col divide-y divide-line text-sm">
        {lines.map((l) => (
          <li key={l.key} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span className="min-w-0 flex-1">
              {l.label}
              <span className="block text-xs text-ink-2">Instant quote ₦{Math.round(l.ngn).toLocaleString()}</span>
            </span>
            <input
              name={`line_${l.key}`}
              type="number"
              inputMode="numeric"
              min={0}
              aria-label={`Firm amount for ${l.label}`}
              className="input !w-36 !py-1.5 text-right"
              value={vals[l.key]}
              onChange={(e) => setVals((v) => ({ ...v, [l.key]: Number(e.target.value) }))}
            />
          </li>
        ))}
      </ul>
      <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${needsOk ? "bg-amber/15" : "bg-green/10 text-green"}`}>
        Firm total ₦{Math.round(newTotal).toLocaleString()} ({pct >= 0 ? "+" : ""}
        {pct.toFixed(1)}% from the instant quote). {needsOk ? `More than ${threshold}%: the client must accept it in the portal.` : `Within ${threshold}%: confirmed straight away.`}
      </p>
      <label className="field">
        Note for the client (what changed and why)
        <textarea name="note" className="input" rows={2} />
      </label>
      <Status s={state} />
      <button className="btn-primary" disabled={pending || blocked.length > 0}>
        {pending ? "Sending…" : "Send firm quote"}
      </button>
    </form>
  );
}

/** Approve or reject one maker-checker request. */
export function DecideForm({ id, blockedReason }: { id: string; blockedReason: string | null }) {
  const [state, action, pending] = useActionState(decideApprovalAction, undefined);
  if (state?.ok) return <Status s={state} />;
  if (blockedReason) return <p className="text-xs font-semibold text-ink-2">{blockedReason}</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="approval_id" value={id} />
      <input name="note" className="input !py-2 text-sm" placeholder="Note (required to reject)" />
      <Status s={state} />
      <div className="flex gap-2">
        <button name="decision" value="approve" className="btn-primary !py-2 text-sm" disabled={pending}>
          Approve
        </button>
        <button name="decision" value="reject" className="btn-ghost !py-2 text-sm text-danger" disabled={pending}>
          Reject
        </button>
      </div>
    </form>
  );
}
