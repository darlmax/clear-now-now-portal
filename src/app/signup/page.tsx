import Link from "next/link";
import { SignupForm } from "@/components/AuthForms";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  const booking = /^\/book\/(CNN-Q-[A-Z0-9]{6})$/.exec(next)?.[1];
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">{booking ? "Create your account to book" : "Create your account"}</h1>
      <p className="mb-4 text-ink-2">
        {booking ? `Your quote ${booking} is saved. Create your account and you go straight back to it to book.` : (await pagesText()).signup_intro}
      </p>
      {booking && (
        <p className="mb-6 rounded-xl bg-mist px-4 py-3 text-sm">
          Already have an account?{" "}
          <Link className="font-bold text-sea underline" href={`/login?next=${encodeURIComponent(next)}`}>
            Sign in to book
          </Link>
        </p>
      )}
      <div className="card p-6">
        <SignupForm next={next} />
      </div>
    </div>
  );
}
