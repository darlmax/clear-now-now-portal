import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { RichText } from "@/components/RichText";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "Terms of Service" };

export default async function TermsPage() {
  const t = (await pagesText()).terms;
  return (
    <DocPage kicker="Legal" title="Terms of Service" draft={t.includes("[to confirm")}>
      <RichText text={t} />
      <p>
        <Link href="/refunds" className="font-bold text-sea underline">
          Refunds and cancellation
        </Link>
      </p>
    </DocPage>
  );
}
