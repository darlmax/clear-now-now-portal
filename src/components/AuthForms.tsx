"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotAction, loginAction, passwordAction, profileAction, resetAction, signupAction } from "@/app/actions/auth";
import { SOURCES } from "@/lib/sources";

export function LoginForm({ next, demo }: { next: string; demo: boolean }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <PasswordField name="password" label="Password" autoComplete="current-password" />
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="-mt-2 text-right text-sm">
        <Link className="font-bold text-sea underline" href="/forgot">
          Forgot password?
        </Link>
      </p>
      <p className="text-sm text-ink-2">
        New here?{" "}
        <Link className="font-bold text-sea underline" href={`/signup?next=${encodeURIComponent(next)}`}>
          Create an account
        </Link>
      </p>
      {demo && (
        <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink-2">
          Demo logins: customer <b>ada@example.com</b> / demo1234 · staff <b>admin@clearnownow.test</b> / admin1234
        </p>
      )}
    </form>
  );
}

function PasswordField({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      {label}
      <span className="relative">
        <input className="input pr-16" name={name} type={show ? "text" : "password"} minLength={8} autoComplete={autoComplete} required />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-bold text-sea" aria-label={show ? "Hide password" : "Show password"}>
          {show ? "Hide" : "Show"}
        </button>
      </span>
    </label>
  );
}

const CODES = [
  ["234", "🇳🇬 +234"],
  ["1", "🇺🇸 +1"],
  ["44", "🇬🇧 +44"],
  ["233", "🇬🇭 +233"],
  ["27", "🇿🇦 +27"],
  ["971", "🇦🇪 +971"],
];

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signupAction, undefined);
  if (state?.ok) return <p className="rounded-lg bg-green/10 px-3 py-3 text-sm font-semibold text-green">{state.ok}</p>;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <fieldset className="field">
        <legend className="mb-1">I am</legend>
        <div className="grid grid-cols-3 gap-2 text-sm font-normal">
          {[
            ["individual", "Individual"],
            ["dealer", "Car dealer"],
            ["commercial", "Business importer"],
          ].map(([v, l], i) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 has-[:checked]:border-green has-[:checked]:bg-green/5">
              <input type="radio" name="account_type" value={v} defaultChecked={i === 0} className="accent-green" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        How did you hear about us? <span className="font-normal text-ink-2">(optional)</span>
        <select name="source" className="input" defaultValue="">
          <option value="">Choose one</option>
          {SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Full name, as on your ID
        <input className="input" name="full_name" autoComplete="name" required />
        <span className="text-xs font-normal text-ink-2">You are the importer. The Form M and bill of lading are in this name (or your company&apos;s).</span>
      </label>
      <div className="field">
        Phone (for SMS and WhatsApp updates)
        <div className="grid grid-cols-[7rem_1fr] gap-2">
          <select name="country_code" className="input" defaultValue="234" aria-label="Country code">
            {CODES.map(([c, l]) => (
              <option key={c} value={c}>
                {l}
              </option>
            ))}
          </select>
          <input className="input" name="phone" type="tel" placeholder="803 123 4567" autoComplete="tel-national" required />
        </div>
      </div>
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <PasswordField name="password" label="Password (8 or more characters)" autoComplete="new-password" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="whatsapp" defaultChecked className="mt-0.5 size-4 accent-green" />
        <span>Send me shipment updates on WhatsApp too. You can switch this off any time in your account.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="terms" required className="mt-0.5 size-4 accent-green" />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="font-bold text-sea underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="font-bold text-sea underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-sm text-ink-2">
        Already have an account?{" "}
        <Link className="font-bold text-sea underline" href={`/login?next=${encodeURIComponent(next)}`}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

function Note({ s }: { s: { error?: string; ok?: string } | undefined }) {
  if (s?.error) return <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{s.error}</p>;
  if (s?.ok) return <p className="rounded-lg bg-green/10 px-3 py-2 text-sm font-semibold text-green">{s.ok}</p>;
  return null;
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotAction, undefined);
  if (state?.ok) return <Note s={state} />;
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <Note s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send me a reset link"}
      </button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <label className="field">
        New password
        <input className="input" name="password" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      <label className="field">
        Type it again
        <input className="input" name="confirm" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      <Note s={state} />
      <button className="btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}

export function ProfileForm({ name, phone, whatsapp }: { name: string; phone: string; whatsapp: boolean }) {
  const [state, action, pending] = useActionState(profileAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="field">
        Full name, as on your ID
        <input className="input" name="full_name" defaultValue={name} required />
      </label>
      <label className="field">
        Phone (for SMS and WhatsApp updates)
        <input className="input" name="phone" type="tel" defaultValue={phone} required />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="whatsapp" defaultChecked={whatsapp} className="mt-0.5 size-4 accent-green" />
        <span>Send me shipment updates on WhatsApp</span>
      </label>
      <Note s={state} />
      <button className="btn-navy" disabled={pending}>
        {pending ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(passwordAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="field">
        Current password
        <input className="input" name="current_password" type="password" autoComplete="current-password" required />
      </label>
      <label className="field">
        New password
        <input className="input" name="new_password" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      <label className="field">
        Type the new password again
        <input className="input" name="confirm" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      <Note s={state} />
      <button className="btn-navy" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
