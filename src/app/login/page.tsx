import Link from "next/link";
import { LoginForm } from "@/components/AuthForms";
import { SEED_DEMO_DATA } from "@/lib/config";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  const booking = /^\/book\/(CNN-Q-[A-Z0-9]{6})$/.exec(next)?.[1];
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">{booking ? "Sign in to book" : "Sign in"}</h1>
      <p className="mb-4 text-ink-2">{booking ? `Your quote ${booking} is saved. Sign in and you go straight back to it.` : "Track your shipments and pay your bills."}</p>
      {booking && (
        <p className="mb-6 rounded-xl bg-mist px-4 py-3 text-sm">
          New to Clear Now Now?{" "}
          <Link className="font-bold text-sea underline" href={`/signup?next=${encodeURIComponent(next)}`}>
            Create an account to book
          </Link>
        </p>
      )}
      <div className="card p-6">
        <LoginForm next={next} demo={SEED_DEMO_DATA} />
      </div>
    </div>
  );
}
