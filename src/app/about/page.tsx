import { DocPage } from "@/components/DocPage";
import { RichText } from "@/components/RichText";
import { getConfig, TBC } from "@/lib/settings";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "About us" };

export default async function AboutPage() {
  const [c, ins, pg] = await Promise.all([getConfig("company"), getConfig("insurance"), pagesText()]);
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
      <RichText text={pg.about_intro} />
      <dl className="grid gap-x-6 gap-y-2 rounded-2xl border border-line p-5 sm:grid-cols-[200px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-sm font-bold text-ink-2">{k}</dt>
            <dd className={v.includes(TBC) ? "text-[#8a5a00]" : ""}>{v}</dd>
          </div>
        ))}
      </dl>
      <RichText text={pg.about_how} />
    </DocPage>
  );
}
