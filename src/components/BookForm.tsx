"use client";
import { useActionState } from "react";
import { bookAction } from "@/app/actions/book";

export function BookForm({
  quoteRef,
  delivers,
  clearing,
  agreementVersion,
  agreement,
  defaults,
}: {
  quoteRef: string;
  delivers: boolean;
  clearing: boolean;
  agreementVersion: string;
  agreement: React.ReactNode;
  defaults: { name: string; phone: string; vin: string; zone: string; bl: string };
}) {
  const [state, action, pending] = useActionState(bookAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="ref" value={quoteRef} />
      <input type="hidden" name="agree_version" value={agreementVersion} />
      <label className="field">
        Importer&apos;s full name
        <input className="input" name="consignee_name" defaultValue={defaults.name} required />
        <span className="text-xs font-normal text-ink-2">The Form M, bill of lading and duty receipts must all carry this exact name (a person or a registered company).</span>
      </label>
      <label className="field">
        Phone for updates
        <input className="input" name="phone" type="tel" defaultValue={defaults.phone} />
      </label>
      <label className="field">
        VIN
        <input className="input font-mono uppercase" name="vin" maxLength={17} defaultValue={defaults.vin} required />
      </label>
      {clearing && (
        <label className="field">
          Bill of lading number
          <input className="input font-mono uppercase" name="bl_number" defaultValue={defaults.bl} required />
        </label>
      )}
      {delivers && (
        <label className="field">
          Delivery address ({defaults.zone})
          <textarea className="input" name="delivery_address" rows={2} required placeholder="House number, street, area, landmark" />
        </label>
      )}
      <div className="field">
        The agreement
        <div className="max-h-80 overflow-y-auto rounded-xl border border-line bg-mist/50 p-4 font-normal" tabIndex={0} aria-label="Service agreement">
          {agreement}
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 size-4 accent-green" />
        <span>
          I have read and accept the service agreement (version {agreementVersion}). I confirm the details I gave about the car are true and the price is the real invoice price.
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
