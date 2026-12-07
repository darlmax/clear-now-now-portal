import { DocPage } from "@/components/DocPage";
import { getConfig, TBC } from "@/lib/settings";

export const metadata = { title: "About us" };

export default async function AboutPage() {
  const [c, ins] = await Promise.all([getConfig("company"), getConfig("insurance")]);
  const rows: [string, string][] = [
    ["Registered name", c.legal_name],
    ["CAC registration", c.cac_number],
    ["Office", c.address],
    ["Phone", c.phone],
    ["Email", c.email],
    ["Licensed Customs agent", `${c.agent_name} (licence ${c.agent_licence})`],
    ["Marine insurance", `${ins.insurer}: ${ins.covers}`],
  ];
  return (
    <DocPage kicker="About" title="Who we are" draft={rows.some(([, v]) => v.includes(TBC))}>
      <p>
        Clear Now Now ships cars from the United States to Nigeria, clears them through Nigeria Customs under a licensed agent, and delivers them to your door. Every stage is recorded with proof in your portal, and every naira you pay is matched to an official receipt.
      </p>
      <dl className="grid gap-x-6 gap-y-2 rounded-2xl border border-line p-5 sm:grid-cols-[200px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-sm font-bold text-ink-2">{k}</dt>
            <dd className={v.includes(TBC) ? "text-[#8a5a00]" : ""}>{v}</dd>
          </div>
        ))}
      </dl>
      <h2>How we work</h2>
      <ul>
        <li>Duty is paid to Nigeria Customs through the bank, in your name, using the PAAR figure.</li>
        <li>Third-party costs (freight, terminal, shipping line) are passed on at cost with receipts. Our fee is shown separately.</li>
        <li>If a real cost comes in lower than quoted, the difference is yours.</li>
        <li>We give target dates, not guarantees: Customs, the port and the shipping lines set many of the timings.</li>
      </ul>
    </DocPage>
  );
}
