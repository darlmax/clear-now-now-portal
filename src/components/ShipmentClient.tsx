"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { sendMessageAction, uploadDocAction } from "@/app/actions/shipment";
import { DOC_CHECKLIST } from "@/lib/stages";

export function DocUpload({ shipmentId }: { shipmentId: string }) {
  const [state, action, pending] = useActionState(uploadDocAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <select name="kind" className="input" defaultValue="id">
          {DOC_CHECKLIST.map((d) => (
            <option key={d.kind} value={d.kind}>
              {d.label.split(" (")[0]}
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

export function MessageForm({ shipmentId, stage }: { shipmentId: string; stage: number }) {
  const [state, action, pending] = useActionState(sendMessageAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="shipment_id" value={shipmentId} />
      <input type="hidden" name="stage" value={stage} />
      <textarea name="body" className="input" rows={2} placeholder="Write to the team…" required />
      <div className="flex items-center justify-between gap-2">
        {state?.error ? <p className="text-sm text-danger">{state.error}</p> : <span />}
        <button className="btn-navy !py-2" disabled={pending}>
          {pending ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}

/** Refreshes the page when the file changes: Supabase Realtime when configured, else a gentle poll. */
export function LiveRefresh({ shipmentId, supabase }: { shipmentId: string; supabase: { url: string; key: string } | null }) {
  const router = useRouter();
  useEffect(() => {
    if (!supabase) {
      const t = setInterval(() => router.refresh(), 30_000);
      return () => clearInterval(t);
    }
    const sb = createBrowserClient(supabase.url, supabase.key);
    const ch = sb
      .channel(`shipment-${shipmentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shipments", filter: `id=eq.${shipmentId}` }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "stage_events", filter: `shipment_id=eq.${shipmentId}` }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `shipment_id=eq.${shipmentId}` }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "payments", filter: `shipment_id=eq.${shipmentId}` }, () => router.refresh())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [shipmentId, supabase, router]);
  return null;
}
