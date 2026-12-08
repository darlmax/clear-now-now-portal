"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { reviewDocAction, sendMessageAction, uploadDocAction } from "@/app/actions/shipment";

/** One document row's upload button: pick a file and it uploads straight away. */
export function DocRowUpload({ shipmentId, kind, label, cta }: { shipmentId: string; kind: string; label: string; cta: string }) {
  const [state, action, pending] = useActionState(uploadDocAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <input type="hidden" name="kind" value={kind} />
      <label className={`btn-ghost cursor-pointer !px-3 !py-1.5 text-xs whitespace-nowrap ${pending ? "pointer-events-none opacity-60" : ""}`}>
        {pending ? "Uploading…" : cta}
        <input
          name="file"
          type="file"
          accept="application/pdf,image/*"
          className="sr-only"
          aria-label={`${cta}: ${label}`}
          onChange={(e) => e.currentTarget.files?.length && form.current?.requestSubmit()}
        />
      </label>
      {state?.error && <p className="text-xs text-danger">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green">Uploaded</p>}
    </form>
  );
}

/** Staff: mark one uploaded file as checked, or reject it with a reason the client sees. */
export function DocReview({ docId }: { docId: string }) {
  const [state, action, pending] = useActionState(reviewDocAction, undefined);
  return (
    <div className="mt-1 flex flex-wrap items-start gap-2">
      <form action={action}>
        <input type="hidden" name="doc_id" value={docId} />
        <input type="hidden" name="decision" value="checked" />
        <button className="rounded-lg bg-green/10 px-2 py-1 text-[11px] font-bold text-green hover:bg-green/20" disabled={pending}>
          ✓ Mark checked
        </button>
      </form>
      <details className="text-[11px]">
        <summary className="cursor-pointer rounded-lg bg-danger/10 px-2 py-1 font-bold text-danger">Reject</summary>
        <form action={action} className="mt-1 flex gap-1">
          <input type="hidden" name="doc_id" value={docId} />
          <input type="hidden" name="decision" value="rejected" />
          <input name="reason" className="input !py-1 text-xs" placeholder="Why, e.g. photo is blurred" required />
          <button className="btn-navy !px-2 !py-1 text-xs" disabled={pending}>
            Send
          </button>
        </form>
      </details>
      {state?.error && <p className="w-full text-xs text-danger">{state.error}</p>}
    </div>
  );
}

export function DocUpload({ shipmentId, kinds }: { shipmentId: string; kinds: { kind: string; label: string }[] }) {
  const [state, action, pending] = useActionState(uploadDocAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <select name="kind" className="input" defaultValue={kinds[0]?.kind}>
          {kinds.map((d) => (
            <option key={d.kind} value={d.kind}>
              {d.label}
            </option>
          ))}
          <option value="other">Other</option>
        </select>
        <input name="file" type="file" accept="application/pdf,image/*" className="input !py-2 text-sm" required />
        <button className="btn-navy !py-2.5" disabled={pending}>
          {pending ? "Uploading…" : "Upload"}
        </button>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green">{state.ok}</p>}
    </form>
  );
}

export function MessageForm({ shipmentId, stage, staff }: { shipmentId: string; stage: number; staff?: boolean }) {
  const [state, action, pending] = useActionState(sendMessageAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <input type="hidden" name="stage" value={stage} />
      <textarea name="body" className="input" rows={2} placeholder={staff ? "Write to the client, or tick internal note…" : "Write to the team…"} required />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {staff && (
          <label className="flex items-center gap-1.5 text-xs font-bold">
            <input type="checkbox" name="internal" className="size-4 accent-amber" /> Internal note (client never sees it)
          </label>
        )}
        {state?.error ? <p className="text-sm text-danger">{state.error}</p> : state?.ok ? <p className="text-sm text-green">{state.ok}</p> : <span />}
        <button className="btn-navy !py-2" disabled={pending}>
          {pending ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}

/** Refreshes the page every 20 seconds while it is open, so new stages, messages and payments show up. */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
