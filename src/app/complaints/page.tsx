import { DocPage } from "@/components/DocPage";
import { getConfig, supportContact } from "@/lib/settings";

export const metadata = { title: "Complaints" };

export default async function ComplaintsPage() {
  const [c, p, sc] = await Promise.all([getConfig("company"), getConfig("policies"), supportContact()]);
  return (
    <DocPage kicker="Help" title="Complaints" draft>
      <p>{p.complaints}</p>
      <h2>How to reach us</h2>
      <ul>
        <li>Message us from your file in the portal (fastest: the whole history is there).</li>
        {sc.whatsapp && <li>WhatsApp: +{sc.whatsapp}</li>}
        <li>Phone: {c.phone}</li>
        <li>Email: {c.email}</li>
      </ul>
      <p>If you are not satisfied with our answer you can contact the Federal Competition and Consumer Protection Commission (FCCPC).</p>
    </DocPage>
  );
}
