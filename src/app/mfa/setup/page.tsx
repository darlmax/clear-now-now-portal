import { redirect } from "next/navigation";
import { MfaSetupForm } from "@/components/MfaForms";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";

export const metadata = { title: "Set up sign-in codes" };

const safe = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/admin");

export default async function MfaSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const u = await requireUser("/mfa/setup");
  if (!isStaff(u.role)) redirect("/dashboard");
  if (u.mfa_enabled) redirect(`/mfa?next=${encodeURIComponent(safe(next))}`);
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Protect your staff account</h1>
      <p className="mb-6 text-ink-2">Staff can see client files and money, so every staff sign-in needs a code from an authenticator app. This takes a minute, once.</p>
      <div className="card p-6">
        <MfaSetupForm next={safe(next)} />
      </div>
    </div>
  );
}
