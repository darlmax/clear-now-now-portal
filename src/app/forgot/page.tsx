import { ForgotForm } from "@/components/AuthForms";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Forgot your password?</h1>
      <p className="mb-6 text-ink-2">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <div className="card p-6">
        <ForgotForm />
      </div>
    </div>
  );
}
