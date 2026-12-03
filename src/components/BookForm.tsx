"use client";
import { useActionState } from "react";
import { bookAction } from "@/app/actions/book";

export function BookForm({ quoteRef, full, defaults }: { quoteRef: string; full: boolean; defaults: { name: string; phone: string; vin: string; zone: string } }) {
  const [state, action, pending] = useActionState(bookAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="ref" value={quoteRef} />
      <label className="field">
        Importer&apos;s full name
        <input className="input" name="consignee_name" defaultValue={defaults.name} required />
        <span className="text-xs font-normal text-ink-2">
          You are the importer. The Form M, bill of lading and duty receipts must all carry this exact name.
        </span>
      </label>
      <label className="field">
        Phone for updates
        <input className="input" name="phone" type="tel" defaultValue={defaults.phone} />
      </label>
      <label className="field">
        VIN
        <input className="input font-mono uppercase" name="vin" maxLength={17} defaultValue={defaults.vin} required />
      </label>
      {full && (
        <label className="field">
          Delivery address ({defaults.zone})
          <textarea className="input" name="delivery_address" rows={2} required placeholder="House number, street, area, landmark" />
        </label>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" className="mt-1 size-4 accent-green" />
        <span>
          I confirm the car is left-hand drive, made within the age limit, has a clean title, and the price I gave is the real invoice price. I understand that the
          quote is an estimate, the PAAR sets the final duty, and I pay in four stages, each with its official receipt.
        </span>
      </label>
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Booking…" : "Book and open my file"}
      </button>
      <p className="text-xs text-ink-2">No payment now. Payment 1 is due once our checks pass and you accept the firm quote at stage 3.</p>
    </form>
  );
}
