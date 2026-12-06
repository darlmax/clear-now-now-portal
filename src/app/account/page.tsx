import { PasswordForm, ProfileForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser("/account");
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">My account</h1>
      <p className="mt-1 text-ink-2">{user.email}</p>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-extrabold">Your details</h2>
          <ProfileForm name={user.full_name} phone={user.phone} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-extrabold">Password</h2>
          <PasswordForm />
        </section>
      </div>
    </div>
  );
}
