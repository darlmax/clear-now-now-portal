import { DocPage } from "@/components/DocPage";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const [c, p] = await Promise.all([getConfig("company"), getConfig("policies")]);
  return (
    <DocPage kicker="Legal" title="Privacy Policy" draft>
      <p>
        {c.legal_name} is the controller of the personal data you give us through this portal. We follow the Nigeria Data Protection Act 2023. Contact for privacy questions: {c.email}.
      </p>
      <h2>What we collect and why</h2>
      <ul>
        <li>Your name, phone and email: to run your account and send updates you ask for.</li>
        <li>ID and tax ID (TIN): needed by law for the Form M and Customs clearance in the importer&apos;s name.</li>
        <li>Car documents (title, invoice, bill of lading): to ship and clear the car.</li>
        <li>Payment records: to account for your money. Card details are handled by Paystack and never reach us.</li>
      </ul>
      <p>We do not collect your BVN. Your bank asks for it directly when the Form M is opened.</p>
      <h2>Who sees it</h2>
      <ul>
        <li>Only staff who need it. ID and tax documents can be opened only by staff whose role allows it, and every opening is logged.</li>
        <li>Nigeria Customs, your bank, the licensed agent, the shipping line and our US partners, only as needed to move your car.</li>
        <li>SMS, WhatsApp and email providers, to deliver messages. WhatsApp updates are sent only if you opt in.</li>
      </ul>
      <h2>How we protect it</h2>
      <p>Uploaded files are encrypted when stored, download links expire after a short time, staff accounts use two-step sign-in, and all access is recorded in an audit log.</p>
      <h2>How long we keep it</h2>
      <p>ID and tax documents are deleted {p.retention_days} days after your file closes. Financial records are kept for as long as Nigerian tax law requires. [to confirm]</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete your data, or object to how we use it, by writing to {c.email}. You can also complain to the Nigeria Data Protection Commission.</p>
    </DocPage>
  );
}
