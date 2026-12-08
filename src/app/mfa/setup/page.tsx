import { redirect } from "next/navigation";
import { MfaSetupForm } from "@/components/MfaForms";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";

export const metadata = { title: "Set up sign-in codes" };

const safe = (n?: string, d = "/admin") => (n && n.startsWith("/") && !n.startsWith("//") ? n : d);

export default async function MfaSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  let { next } = await searchParams;
  const u = await requireUser("/mfa/setup", { skipMfa: true });
  const staff = isStaff(u.role);
  const dflt = staff ? "/admin" : "/account";
  next = safe(next, dflt);
  if (u.mfa_enabled) redirect(`/mfa?next=${encodeURIComponent(next)}`);
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">{staff ? "Protect your staff account" : "Turn on sign-in codes"}</h1>
      <p className="mb-6 text-ink-2">
        {staff
          ? "Staff can see client files and money, so every staff sign-in needs a code from an authenticator app. This takes a minute, once."
          : "Optional extra protection: after your password, you'll enter a code from an authenticator app (Google Authenticator, Microsoft Authenticator or similar) on your phone."}
      </p>
      <div className="card p-6">
        <MfaSetupForm next={next} />
      </div>
    </div>
  );
}
