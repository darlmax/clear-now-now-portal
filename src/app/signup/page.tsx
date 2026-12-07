import { SignupForm } from "@/components/AuthForms";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Create your account</h1>
      <p className="mb-6 text-ink-2">Manage your shipments from anywhere in the world: quotes, documents, payments and every stage in one place.</p>
      <div className="card p-6">
        <SignupForm next={next} />
      </div>
    </div>
  );
}
