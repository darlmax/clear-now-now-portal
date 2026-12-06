import Link from "next/link";
import { ResetForm } from "@/components/AuthForms";

export const metadata = { title: "Choose a new password" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Choose a new password</h1>
      <p className="mb-6 text-ink-2">At least 8 characters.</p>
      <div className="card p-6">
        {token ? (
          <ResetForm token={token} />
        ) : (
          <p className="text-sm">
            This link is incomplete.{" "}
            <Link className="font-bold text-sea underline" href="/forgot">
              Ask for a new one
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
