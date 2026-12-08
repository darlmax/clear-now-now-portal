import { redirect } from "next/navigation";
import { MfaCodeForm } from "@/components/MfaForms";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { staffMfaNeeded } from "@/lib/config";

export const metadata = { title: "Sign-in code" };

const safe = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/admin");

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const u = await requireUser("/mfa");
  if (!isStaff(u.role)) redirect("/dashboard");
  if (!staffMfaNeeded(u.mfa_enabled, u.role)) redirect(safe(next));
  if (!u.mfa_enabled) redirect(`/mfa/setup?next=${encodeURIComponent(safe(next))}`);
  if (u.mfa_ok) redirect(safe(next));
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Enter your code</h1>
      <p className="mb-6 text-ink-2">Staff accounts need a code from your authenticator app as well as your password. Lost your phone? Ask the owner to reset it.</p>
      <div className="card p-6">
        <MfaCodeForm next={safe(next)} />
      </div>
    </div>
  );
}
