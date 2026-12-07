import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { AGREEMENT_VERSION } from "@/lib/config";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Terms of Service" };

export default async function TermsPage() {
  const [c, p] = await Promise.all([getConfig("company"), getConfig("policies")]);
  return (
    <DocPage kicker="Legal" title="Terms of Service" draft>
      <p>
        These terms cover your use of the Clear Now Now portal, operated by {c.legal_name}. Each booking is also covered by a service agreement you accept when booking (current version {AGREEMENT_VERSION}), which you can read again from your file at any time.
      </p>
      <h2>Your account</h2>
      <ul>
        <li>Give true details. The importer named on a booking must be the person or company on the Form M and bill of lading.</li>
        <li>Keep your password private. Tell us at once if you think someone else has used your account.</li>
      </ul>
      <h2>Quotes</h2>
      <p>
        Instant quotes are estimates. Customs duty is set by Nigeria Customs on the PAAR. A quote marked indicative depends on rates still being confirmed. We confirm a firm quote at stage 3. {p.fx_after_hold}
      </p>
      <h2>Payments</h2>
      <p>You pay in stages, each shown in your portal with what it covers. {p.extra_charges}</p>
      <h2>Refunds and cancellation</h2>
      <p>
        See <Link href="/refunds" className="font-bold text-sea underline">Refunds and cancellation</Link>.
      </p>
      <h2>Our responsibility</h2>
      <p>We are responsible for the work we do and for delays we cause. We are not responsible for decisions of Nigeria Customs, terminals, shipping lines or banks, but we will tell you about them promptly and help you through them. [to confirm with lawyer: liability limits]</p>
      <h2>Complaints and law</h2>
      <p>
        {p.complaints} These terms are governed by the laws of the Federal Republic of Nigeria. [to confirm with lawyer]
      </p>
    </DocPage>
  );
}
