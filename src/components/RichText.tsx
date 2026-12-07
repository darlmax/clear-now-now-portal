import { AGREEMENT_VERSION } from "@/lib/config";
import { fill } from "@/lib/content-defaults";
import { getConfig } from "@/lib/settings";

/**
 * Renders wording edited in Staff > Wording. Lines starting "## " are headings, "- " are bullet
 * points, blank lines split paragraphs. {legal_name}, {email}, {phone}, {address},
 * {retention_days}, {agreement_version} and {policy:name} are filled from Settings.
 */
export async function RichText({ text }: { text: string }) {
  const [c, p] = await Promise.all([getConfig("company"), getConfig("policies")]);
  const vars: Record<string, string | number> = { ...(c as unknown as Record<string, string>), retention_days: p.retention_days, agreement_version: AGREEMENT_VERSION };
  for (const [k, v] of Object.entries(p)) vars[`policy:${k}`] = v as string | number;
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{para.join(" ")}</p>);
    if (bullets.length)
      blocks.push(
        <ul key={blocks.length}>
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>,
      );
    para = [];
    bullets = [];
  };
  for (const raw of fill(text, vars).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) flush();
    else if (line.startsWith("## ")) {
      flush();
      blocks.push(<h2 key={blocks.length}>{line.slice(3)}</h2>);
    } else if (line.startsWith("- ")) {
      if (para.length) {
        const keep = bullets;
        bullets = [];
        flush();
        bullets = keep;
      }
      bullets.push(line.slice(2));
    } else {
      if (bullets.length) flush();
      para.push(line);
    }
  }
  flush();
  return <>{blocks}</>;
}
