import { resendVerifyAction } from "@/app/actions/auth";
import { PasswordForm, ProfileForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";
import { isStaff, ROLE_LABEL } from "@/lib/roles";
import Link from "next/link";
import { disableMyMfaAction } from "@/app/actions/users";
import { ActionForm } from "@/components/AdminControls";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
  const { verify } = await searchParams;
  const user = await requireUser("/account");
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">My account</h1>
      <p className="mt-1 text-ink-2">
        {user.email}
        {isStaff(user.role) && ` · ${ROLE_LABEL[user.role]}${user.mfa_enabled ? " · authenticator on" : ""}`}
      </p>
      {!user.email_verified_at && (
        <form action={resendVerifyAction} className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber/15 px-4 py-3 text-sm">
          <span>{verify === "sent" ? "We sent a new confirmation link. Check your inbox and spam folder." : "Please confirm your email so we can reach you about your shipments."}</span>
          <button className="btn-ghost !py-1.5 text-xs">Send the link again</button>
        </form>
      )}
      {verify === "done" && <p className="mt-4 rounded-xl bg-green/10 px-4 py-3 text-sm font-semibold text-green">Email confirmed. Thank you.</p>}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-extrabold">Your details</h2>
          <ProfileForm name={user.full_name} phone={user.phone} whatsapp={user.whatsapp_opt_in} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-extrabold">Password</h2>
          <PasswordForm />
        </section>
        {!isStaff(user.role) && (
          <section className="card p-6 md:col-span-2">
            <h2 className="text-lg font-extrabold">Sign-in codes (optional)</h2>
            {user.mfa_enabled ? (
              <>
                <p className="mt-1 text-sm text-ink-2">On. After your password you enter a code from your authenticator app. To turn it off, enter a current code.</p>
                <ActionForm action={disableMyMfaAction} submit="Turn off sign-in codes" btn="btn-ghost !py-2" className="mt-3 max-w-sm">
                  <input name="code" className="input" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" />
                </ActionForm>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-ink-2">Off. For extra protection, ask for a code from an authenticator app on your phone each time you sign in.</p>
                <Link href="/mfa/setup?next=/account" className="btn-navy mt-3 inline-flex !py-2">
                  Turn on sign-in codes
                </Link>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
