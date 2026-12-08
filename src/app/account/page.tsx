import { resendVerifyAction } from "@/app/actions/auth";
import { PasswordForm, ProfileForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";
import { isStaff, ROLE_LABEL } from "@/lib/roles";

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
      </div>
    </div>
  );
}
