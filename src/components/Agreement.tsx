import type { ConfigShape } from "@/lib/settings";
import { payStagesFor, SERVICE_LABEL, weClear } from "@/lib/stages";
import type { Service } from "@/lib/types";

/**
 * The service agreement the client accepts when booking. DRAFT wording: a Nigerian lawyer
 * must review it before launch. The version is recorded on every booking.
 */
export function Agreement({
  version,
  service,
  company,
  insurance,
  policies,
  boundary,
}: {
  version: string;
  service: Service;
  company: ConfigShape["company"];
  insurance: ConfigShape["insurance"];
  policies: ConfigShape["policies"];
  boundary: ConfigShape["services"][Service];
}) {
  const pay = payStagesFor(service);
  const stages = ([1, 2, 3, 4] as const).filter((p) => pay[p].covers);
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed">
      <p className="text-xs font-bold text-ink-2 uppercase">
        Service agreement · version {version} · draft for legal review
      </p>
      <p>
        Between <b>{company.legal_name}</b> (CAC {company.cac_number}, {company.address}) and you, the importer named in this booking, for the service: <b>{SERVICE_LABEL[service]}</b>.
      </p>
      <h3 className="font-extrabold">1. What we do</h3>
      <ul className="list-disc pl-5">
        {boundary.included.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <h3 className="font-extrabold">2. What is not included</h3>
      <ul className="list-disc pl-5">
        {boundary.excluded.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {weClear(service) && (
        <p>
          Customs clearing is carried out under the licence of <b>{company.agent_name}</b> (licence {company.agent_licence}). Duty, levies and VAT are set by Nigeria Customs on the PAAR and paid to Customs through the bank in your name.
        </p>
      )}
      <h3 className="font-extrabold">3. How you pay</h3>
      <ol className="list-decimal pl-5">
        {stages.map((p) => (
          <li key={p}>
            <b>{pay[p].title}:</b> {pay[p].covers}
          </li>
        ))}
      </ol>
      <p>Each bill is due only when its stage is reached and is shown in your portal with the official receipt. The next stage can wait until the bill is paid.</p>
      <h3 className="font-extrabold">4. Estimates, savings and extra charges</h3>
      <p>The instant quote is an estimate. At stage 3 we confirm a firm quote after checking your documents and the car; if it differs from the estimate by more than the threshold shown, you accept it in the portal before we continue.</p>
      <p>{policies.savings}</p>
      <p>{policies.extra_charges}</p>
      <p>{policies.fx_after_hold}</p>
      <h3 className="font-extrabold">5. Port time</h3>
      <p>Terminal storage, shipping-line demurrage and container detention start after their free days. Charges caused by late payment or missing documents from you are yours; charges caused by our delay are ours.</p>
      {!["clear_only", "clear_deliver"].includes(service) && (
        <>
          <h3 className="font-extrabold">6. Insurance</h3>
          <p>
            Marine insurance with {insurance.insurer}. Insured value: {insurance.insured_value}. Covers: {insurance.covers}. Not covered: {insurance.exclusions}. Claims: {insurance.claims}.
          </p>
        </>
      )}
      <h3 className="font-extrabold">7. Cancellation and refunds</h3>
      <p>{policies.cancellation}</p>
      <p>{policies.refund}</p>
      <h3 className="font-extrabold">8. Your documents and data</h3>
      <p>
        You confirm that the details and documents you give are true, that the price paid is the real invoice price, and that you are the importer. We keep ID and tax documents encrypted, only staff who need them can open them, and they are deleted {policies.retention_days} days after your file closes. See the Privacy Policy.
      </p>
      <h3 className="font-extrabold">9. Complaints</h3>
      <p>{policies.complaints}</p>
    </div>
  );
}
