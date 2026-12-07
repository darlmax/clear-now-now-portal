"use client";
import { useActionState, useEffect, useState } from "react";
import { confirmMfaSetup, mfaCodeAction, startMfaSetup } from "@/app/actions/users";
import { Status } from "@/components/AdminControls";

function CodeInput() {
  return (
    <label className="field">
      6-digit code from your authenticator app
      <input name="code" className="input text-center font-mono text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
    </label>
  );
}

export function MfaCodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(mfaCodeAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <CodeInput />
      <Status s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}

export function MfaSetupForm({ next }: { next: string }) {
  const [setup, setSetup] = useState<{ qr?: string; secret?: string; error?: string } | null>(null);
  const [state, action, pending] = useActionState(confirmMfaSetup, undefined);
  useEffect(() => {
    startMfaSetup().then(setSetup);
  }, []);
  if (!setup) return <p className="text-sm text-ink-2">Preparing your code…</p>;
  if (setup.error) return <Status s={{ error: setup.error }} />;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Install Google Authenticator, Microsoft Authenticator or Authy on your phone.</li>
        <li>In the app, add an account and scan this code.</li>
        <li>Type the 6-digit code the app shows.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code for your authenticator app" className="mx-auto size-52 rounded-xl border border-line" />
      <p className="text-center text-xs text-ink-2">
        Can&apos;t scan? Enter this key: <code className="font-mono font-bold break-all">{setup.secret}</code>
      </p>
      <CodeInput />
      <Status s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Checking…" : "Turn on and continue"}
      </button>
    </form>
  );
}
