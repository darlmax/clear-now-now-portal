import { ComplaintForm } from "@/components/ComplaintForm";
import { DocPage } from "@/components/DocPage";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getConfig, supportContact } from "@/lib/settings";

export const metadata = { title: "Complaints" };

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<{ file?: string }> }) {
  const { file } = await searchParams;
  const [c, p, sc, user] = await Promise.all([getConfig("company"), getConfig("policies"), supportContact(), getUser()]);
  const files = user ? (await db.list("shipments", { where: { user_id: user.id } })).map((s) => s.ref) : [];
  return (
    <DocPage kicker="Help" title="Complaints" draft>
      <p>{p.complaints}</p>
      <h2>Raise a complaint</h2>
      <p>You get a reference straight away, a named person replies within one working day, and you can see every reply by email.</p>
      <ComplaintForm files={files} file={file ?? ""} name={user?.full_name ?? ""} email={user?.email ?? ""} phone={user?.phone ?? ""} />
      <h2>Other ways to reach us</h2>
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
