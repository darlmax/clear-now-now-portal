import { DocPage } from "@/components/DocPage";
import { RichText } from "@/components/RichText";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const t = (await pagesText()).privacy;
  return (
    <DocPage kicker="Legal" title="Privacy Policy" draft={t.includes("[to confirm")}>
      <RichText text={t} />
    </DocPage>
  );
}
