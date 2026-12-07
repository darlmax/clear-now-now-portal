import { LoginForm } from "@/components/AuthForms";
import { SEED_DEMO_DATA } from "@/lib/config";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Sign in</h1>
      <p className="mb-6 text-ink-2">Track your shipments and pay your bills.</p>
      <div className="card p-6">
        <LoginForm next={next} demo={SEED_DEMO_DATA} />
      </div>
    </div>
  );
}
