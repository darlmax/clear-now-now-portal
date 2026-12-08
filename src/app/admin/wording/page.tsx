import { ContentEditor, HomepageEditor, MessagesEditor, PagesEditor, PhotosEditor, QuoteTextEditor } from "@/components/WordingEditors";
import { requirePerm } from "@/lib/auth";
import { HOMEPAGE_DEFAULT, MESSAGE_HELP, MESSAGES_DEFAULT, PAGES_DEFAULT, QUOTE_DEFAULT } from "@/lib/content-defaults";
import { BASE_PATH } from "@/lib/links";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { ALL_SERVICES, DEFAULT_SERVICE_LABEL, defaultPayStagesFor, defaultStagesFor, DOC_LISTS } from "@/lib/stages";
import type { Service } from "@/lib/types";
import { homepageText, pagesText, quoteText } from "@/lib/wording";

export const metadata = { title: "Staff · Wording" };

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-20 p-5">
      <h2 className="text-lg font-extrabold">{title}</h2>
      <p className="mb-4 text-sm text-ink-2">{note}</p>
      {children}
    </section>
  );
}

const LINKS = [
  ["home", "Homepage"],
  ["photos", "Homepage photos"],
  ["stages", "Services, stages, payments, documents"],
  ["quote", "Quote page"],
  ["pages", "About, terms, privacy"],
  ["messages", "SMS, WhatsApp and email"],
];

export default async function WordingPage() {
  const me = await requirePerm("system.view", "/admin/wording");
  const ro = !can(me.role, "content.edit");
  const [home, content, qt, pages, messages] = await Promise.all([homepageText(), getConfig("content"), quoteText(), pagesText(), getConfig("messages")]);
  const labels = { ...DEFAULT_SERVICE_LABEL } as Record<Service, string>;
  const stages = Object.fromEntries(ALL_SERVICES.map((s) => [s, defaultStagesFor(s).map(({ key, no, title, proof, hint, days }) => ({ key, no, title, proof, hint, days }))])) as Parameters<typeof ContentEditor>[0]["stages"];
  const pay = Object.fromEntries(ALL_SERVICES.map((s) => [s, defaultPayStagesFor(s)])) as Parameters<typeof ContentEditor>[0]["pay"];
  const docs = { ship: DOC_LISTS.ship.map(({ okey, label, required }) => ({ okey, label, required })), clear: DOC_LISTS.clear.map(({ okey, label, required }) => ({ okey, label, required })), cargo: DOC_LISTS.cargo.map(({ okey, label, required }) => ({ okey, label, required })) };
  const liveLabels = Object.fromEntries(ALL_SERVICES.map((s) => [s, content.services?.[s]?.label || labels[s]])) as Record<Service, string>;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Wording</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Everything clients read on the site, in their file and in messages. Changes show at once and every save is in the audit log. Rates and fees are in Rates &amp; FX (with a second person&apos;s approval); company, insurer, policies and port days are in Settings.
        </p>
        <nav className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
          {LINKS.map(([id, l]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-mist px-3 py-1.5">
              {l}
            </a>
          ))}
        </nav>
      </div>
      <Section id="home" title="Homepage" note="Headline, buttons, service tiles, service cards and promises. The stage list on the homepage comes from the Full service stages below.">
        <HomepageEditor value={home} defaults={HOMEPAGE_DEFAULT} readOnly={ro} />
      </Section>
      <Section id="photos" title="Homepage photos" note="JPG, PNG or WebP under 4 MB. Use photos you own or have a licence for. Without an uploaded banner photo, the built-in banner photos (and the list under Homepage > Banner photos) show; without the other three, the built-in photos shown here are used.">
        <PhotosEditor images={home.images} readOnly={ro} base={BASE_PATH} />
      </Section>
      <Section id="stages" title="Services, stages, payments and documents" note="Names and explanations clients see in their file, on quotes, receipts and the agreement.">
        <ContentEditor value={content} services={ALL_SERVICES} serviceLabels={labels} stages={stages} pay={pay} docs={docs} readOnly={ro} />
      </Section>
      <Section id="quote" title="Quote page" note="Heading, notes and the small print under every quote.">
        <QuoteTextEditor value={qt} defaults={QUOTE_DEFAULT} serviceLabels={liveLabels} readOnly={ro} />
      </Section>
      <Section id="pages" title="About, terms, privacy and page intros" note="Have a Nigerian lawyer review the terms and privacy wording before launch.">
        <PagesEditor value={pages} defaults={PAGES_DEFAULT} readOnly={ro} />
      </Section>
      <Section id="messages" title="SMS, WhatsApp and email messages" note="Sent automatically at each step. The WhatsApp message uses your approved Termii template; the text here fills its update field.">
        <MessagesEditor value={messages} defaults={MESSAGES_DEFAULT} help={MESSAGE_HELP} readOnly={ro} />
      </Section>
    </div>
  );
}
