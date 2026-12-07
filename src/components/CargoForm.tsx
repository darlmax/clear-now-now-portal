"use client";
import { useActionState } from "react";
import { cargoEnquiryAction } from "@/app/actions/cargo";

export function CargoForm({ name, email, phone, service }: { name: string; email: string; phone: string; service?: string }) {
  const [state, action, pending] = useActionState(cargoEnquiryAction, undefined);
  if (state?.ok)
    return (
      <div className="rounded-2xl bg-green/10 p-5">
        <p className="text-lg font-extrabold text-green">Enquiry {state.ref} received</p>
        <p className="mt-1 text-sm">{state.ok}</p>
      </div>
    );
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          Your name
          <input name="name" className="input" defaultValue={name} required />
        </label>
        <label className="field">
          Email
          <input name="email" type="email" className="input" defaultValue={email} required />
        </label>
        <label className="field">
          Phone
          <input name="phone" className="input" defaultValue={phone} required />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          Service
          <select name="service" className="input" defaultValue={service === "ship_and_clear" ? "ship_and_clear" : "clear_only"}>
            <option value="clear_only">Clearing only (already shipped)</option>
            <option value="ship_and_clear">Shipping and clearing</option>
          </select>
        </label>
        <label className="field">
          Container
          <select name="container" className="input">
            <option value="20ft">20 ft</option>
            <option value="40ft">40 ft</option>
            <option value="shared">Shared / part load</option>
          </select>
        </label>
        <label className="field">
          From (country, port)
          <input name="origin" className="input" placeholder="e.g. China, Ningbo" />
        </label>
      </div>
      <label className="field">
        What are the goods?
        <textarea name="commodity" className="input" rows={3} placeholder="Describe the goods, quantities, new or used" required />
      </label>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="field">
          HS code (if known)
          <input name="hs_code" className="input" />
        </label>
        <label className="field">
          Weight (kg)
          <input name="weight_kg" type="number" min={0} className="input" />
        </label>
        <label className="field">
          Volume (m³)
          <input name="volume_cbm" type="number" min={0} step="any" className="input" />
        </label>
        <label className="field">
          Value (US$)
          <input name="value_usd" type="number" min={0} className="input" />
        </label>
      </div>
      <label className="field">
        Permits or certificates you have (SONCAP, NAFDAC…)
        <input name="permits" className="input" />
      </label>
      <label className="field">
        Anything else
        <textarea name="notes" className="input" rows={2} />
      </label>
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn-primary self-start" disabled={pending}>
        {pending ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
