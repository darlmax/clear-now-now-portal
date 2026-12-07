import { DocPage } from "@/components/DocPage";
import { SUPPORT_WHATSAPP } from "@/lib/config";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Complaints" };

export default async function ComplaintsPage() {
  const [c, p] = await Promise.all([getConfig("company"), getConfig("policies")]);
  return (
    <DocPage kicker="Help" title="Complaints" draft>
      <p>{p.complaints}</p>
      <h2>How to reach us</h2>
      <ul>
        <li>Message us from your file in the portal (fastest: the whole history is there).</li>
        {SUPPORT_WHATSAPP && <li>WhatsApp: +{SUPPORT_WHATSAPP}</li>}
        <li>Phone: {c.phone}</li>
        <li>Email: {c.email}</li>
      </ul>
      <p>If you are not satisfied with our answer you can contact the Federal Competition and Consumer Protection Commission (FCCPC).</p>
    </DocPage>
  );
}
