"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { addUpdateAction, completeStageAction, createBillAction, recordActualAction, sendFirmQuoteAction, testMessageAction } from "@/app/actions/admin";
import type { QuoteLine } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;

function Status({ s }: { s: R }) {
  if (s?.error) return <p className="text-sm text-danger">{s.error}</p>;
  if (s?.ok) return <p className="text-sm font-semibold text-green">{s.ok}</p>;
  return null;
}

function useResetOnOk(state: R) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function CompleteStageForm({
  shipmentId,
  next,
  billDefault,
  previousUnpaid,
}: {
  shipmentId: string;
  next: { no: number; title: string; proof: string; pay?: number } | null;
  billDefault: { amount: number; label: string } | null;
  previousUnpaid: boolean;
}) {
  const [state, action, pending] = useActionState(completeStageAction, undefined);
  const ref = useResetOnOk(state);
  if (!next) return <p className="text-sm text-ink-2">All stages complete.</p>;
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <p className="text-sm">
        Next: <b>Stage {next.no} · {next.title}</b>
      </p>
      {previousUnpaid && <p className="rounded-lg bg-amber/15 px-3 py-2 text-xs font-semibold">A bill on this file is still unpaid. Check before moving the car on.</p>}
      <label className="field">
        Note the client sees
        <textarea name="note" className="input" rows={2} required />
      </label>
      <label className="field">
        Proof ({next.proof})
        <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
      </label>
      {next.no === 6 && (
        <div className="grid grid-cols-2 gap-2">
          <label className="field">
            Vessel
            <input name="vessel" className="input" />
          </label>
          <label className="field">
            ETA Lagos
            <input name="eta" type="date" className="input" />
          </label>
        </div>
      )}
      {next.no === 9 && (
        <div className="grid grid-cols-2 gap-2">
          <label className="field">
            Terminal
            <select name="terminal" className="input" defaultValue="">
              <option value="">Choose</option>
              <option>PTML</option>
              <option>Tin Can</option>
              <option>Apapa</option>
              <option>Lekki Deep Sea Port</option>
            </select>
          </label>
          <label className="field">
            Arrival date
            <input name="arrived_at" type="date" className="input" />
          </label>
        </div>
      )}
      {billDefault && (
        <div className="rounded-xl border border-amber bg-amber/10 p-3">
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider">Bill payment {next.pay} with this stage</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
            <label className="field">
              Amount (₦)
              <input name="bill_amount" type="number" min={0} defaultValue={billDefault.amount} className="input" />
            </label>
            <label className="field">
              What it covers
              <input name="bill_label" defaultValue={billDefault.label} className="input" />
            </label>
          </div>
          <p className="mt-1 text-xs text-ink-2">
            {next.pay === 2 ? "Use the exact duty on the PAAR." : "Pre-filled from the quote. Set 0 to skip."}
          </p>
        </div>
      )}
      <Status s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Saving…" : `Complete stage ${next.no}`}
      </button>
    </form>
  );
}

export function UpdateForm({ shipmentId }: { shipmentId: string }) {
  const [state, action, pending] = useActionState(addUpdateAction, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="flex gap-2 text-sm font-semibold">
        <label className="flex items-center gap-1.5">
          <input type="radio" name="kind" value="update" defaultChecked className="accent-green" /> Update
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="kind" value="issue" className="accent-amber" /> Raise an issue
        </label>
      </div>
      <textarea name="note" className="input" rows={2} placeholder="e.g. Exam booked for Tuesday" required />
      <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" />
      <Status s={state} />
      <button className="btn-navy !py-2.5" disabled={pending}>
        Post
      </button>
    </form>
  );
}

export function BillForm({ shipmentId }: { shipmentId: string }) {
  const [state, action, pending] = useActionState(createBillAction, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <select name="pay_stage" className="input" defaultValue="3">
          <option value="1">Pay 1</option>
          <option value="2">Pay 2</option>
          <option value="3">Pay 3</option>
          <option value="4">Pay 4</option>
        </select>
        <input name="amount" type="number" min={1} className="input" placeholder="Amount ₦" required />
      </div>
      <input name="label" className="input" placeholder="e.g. Customs debit note (official notice attached)" required />
      <Status s={state} />
      <button className="btn-ghost !py-2.5" disabled={pending}>
        Send bill
      </button>
    </form>
  );
}

export function ActualForm({ shipmentId, lines }: { shipmentId: string; lines: QuoteLine[] }) {
  const [state, action, pending] = useActionState(recordActualAction, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select name="line_key" className="input">
          {lines.map((l) => (
            <option key={l.key} value={l.key}>
              {l.label}
            </option>
          ))}
        </select>
        <input name="amount" type="number" min={0} className="input w-36" placeholder="Actual ₦" required />
      </div>
      <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" />
      <Status s={state} />
      <button className="btn-ghost !py-2.5" disabled={pending}>
        Record actual with receipt
      </button>
    </form>
  );
}

export function TestMessageForm({ defaultPhone, defaultEmail }: { defaultPhone: string; defaultEmail: string }) {
  const [state, action, pending] = useActionState(testMessageAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
        <select name="channel" className="input" defaultValue="email" onChange={(e) => {
          const to = e.currentTarget.form?.elements.namedItem("to") as HTMLInputElement | null;
          if (to) to.value = e.currentTarget.value === "email" ? defaultEmail : defaultPhone;
        }}>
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

export function FirmQuoteForm({
  shipmentId,
  lines,
  total,
  threshold,
  current,
}: {
  shipmentId: string;
  lines: QuoteLine[];
  total: number;
  threshold: number;
  current: Record<string, number> | null;
}) {
  const [state, action, pending] = useActionState(sendFirmQuoteAction, undefined);
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((l) => [l.key, current?.[l.key] ?? l.ngn])));
  const newTotal = Object.values(vals).reduce((a, b) => a + (Number(b) || 0), 0);
  const pct = total ? ((newTotal - total) / total) * 100 : 0;
  const needsOk = Math.abs(pct) > threshold;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-2">
              <th className="py-1 font-bold">Line</th>
              <th className="py-1 text-right font-bold">Instant quote</th>
              <th className="py-1 text-right font-bold">Firm (₦)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lines.map((l) => (
              <tr key={l.key}>
                <td className="py-1.5 pr-2">{l.label}</td>
                <td className="py-1.5 text-right">{Math.round(l.ngn).toLocaleString()}</td>
                <td className="py-1.5 text-right">
                  <input
                    name={`line_${l.key}`}
                    type="number"
                    min={0}
                    className="input !w-32 !py-1.5 text-right"
                    value={vals[l.key]}
                    onChange={(e) => setVals((v) => ({ ...v, [l.key]: Number(e.target.value) }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${needsOk ? "bg-amber/15" : "bg-green/10 text-green"}`}>
        Firm total ₦{Math.round(newTotal).toLocaleString()} ({pct >= 0 ? "+" : ""}
        {pct.toFixed(1)}% from the instant quote).{" "}
        {needsOk ? `More than ${threshold}%: the client must accept it in the portal.` : `Within ${threshold}%: confirmed straight away.`}
      </p>
      <label className="field">
        Note for the client (what changed and why)
        <textarea name="note" className="input" rows={2} />
      </label>
      <Status s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send firm quote"}
      </button>
    </form>
  );
}
