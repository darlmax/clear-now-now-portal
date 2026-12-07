import Link from "next/link";
import { FindQuoteForm } from "@/components/FindQuoteForm";

export const metadata = { title: "Find a saved quote" };

export default function FindQuotePage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Find a saved quote</h1>
      <p className="mb-6 text-ink-2">
        Enter the reference from your quote. Signed in? Your quotes and files are on{" "}
        <Link href="/dashboard" className="font-bold text-sea underline">
          My shipments
        </Link>
        .
      </p>
      <div className="card p-6">
        <FindQuoteForm />
      </div>
    </div>
  );
}
