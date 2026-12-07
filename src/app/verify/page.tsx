import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyEmailToken } from "@/lib/auth";

export const metadata = { title: "Confirm email" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  if (token && (await verifyEmailToken(token))) redirect("/account?verify=done");
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">Link not valid</h1>
      <p className="mt-2 text-ink-2">This confirmation link has expired or was already used. Sign in and ask for a new one from your account page.</p>
      <Link href="/account" className="btn-primary mt-6 inline-block">
        Go to my account
      </Link>
    </div>
  );
}
