"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { findQuoteAction } from "@/app/actions/quote";

export function FindQuoteForm() {
  const [state, action, pending] = useActionState(findQuoteAction, undefined);
  const router = useRouter();
  useEffect(() => {
    if (state?.ref) router.push(`/quote/${state.ref}`);
  }, [state, router]);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="field">
        Quote reference
        <input name="ref" className="input font-mono uppercase" placeholder="CNN-Q-7K3P9A" required />
      </label>
      <label className="field">
        Email or phone on your account
        <input name="contact" className="input" placeholder="Only needed if you saved it to an account" />
      </label>
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Looking…" : "Find my quote"}
      </button>
    </form>
  );
}
