"use client";
import Link from "next/link";
import { useActionState } from "react";
import { forgotAction, loginAction, passwordAction, profileAction, resetAction, signupAction } from "@/app/actions/auth";

export function LoginForm({ next, demo }: { next: string; demo: boolean }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field">
        Password
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </label>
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

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signupAction, undefined);
  if (state?.ok) return <p className="rounded-lg bg-green/10 px-3 py-3 text-sm font-semibold text-green">{state.ok}</p>;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="field">
        Full name, as on your ID
        <input className="input" name="full_name" autoComplete="name" required />
        <span className="text-xs font-normal text-ink-2">You are the importer. The Form M and bill of lading are in this name.</span>
      </label>
      <label className="field">
        Phone (for SMS and WhatsApp updates)
        <input className="input" name="phone" type="tel" placeholder="+234 803 123 4567" autoComplete="tel" required />
      </label>
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field">
        Password
        <input className="input" name="password" type="password" minLength={8} autoComplete="new-password" required />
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

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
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
