import { GatesEditor, PoliciesEditor, PortTimesEditor, SailingsEditor, ServicesEditor, TestimonialsEditor, TextFields } from "@/components/SettingsEditors";
import { requirePerm } from "@/lib/auth";
import { can } from "@/lib/roles";
import { getConfig } from "@/lib/settings";
import { ALL_SERVICES, defaultGates, docChecklist, SERVICE_LABEL, stagesFor, type Gate } from "@/lib/stages";

export const metadata = { title: "Staff · Settings" };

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
  ["company", "Company"],
  ["insurance", "Insurance"],
  ["services", "Service boundaries"],
  ["port", "Port free days"],
  ["sailings", "Sailings"],
  ["policies", "Policies"],
  ["gates", "Stage gates"],
  ["reviews", "Client reviews"],
];

export default async function SettingsPage() {
  const me = await requirePerm("system.view", "/admin/settings");
  const ro = !can(me.role, "settings.edit");
  const [company, insurance, services, pt, sailings, note, policies, gates, testimonials] = await Promise.all([
    getConfig("company"),
    getConfig("insurance"),
    getConfig("services"),
    getConfig("port_times"),
    getConfig("sailings"),
    getConfig("consolidation_note"),
    getConfig("policies"),
    getConfig("stage_gates"),
    getConfig("testimonials"),
  ]);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Business facts that appear on the public site, quotes and agreements. Anything still marked <b>[to confirm]</b> is a placeholder and shows to clients as such. Every save is in the audit log.
        </p>
        <nav className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
          {LINKS.map(([id, l]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-mist px-3 py-1.5">
              {l}
            </a>
          ))}
        </nav>
      </div>
      <Section id="company" title="Company and licensed agent" note="Shown in the footer, About page, agreement and receipts.">
        <TextFields
          k="company"
          value={company}
          readOnly={ro}
          labels={{ legal_name: "Registered name", cac_number: "CAC registration number", agent_name: "Licensed Customs agent (company)", agent_licence: "Agent licence number", insurance_summary: "Insurance in one line", whatsapp: "WhatsApp number for clients (e.g. 2348031234567)" }}
        />
      </Section>
      <Section id="insurance" title="Marine insurance" note="From the insurer's policy schedule.">
        <TextFields k="insurance" value={insurance} readOnly={ro} labels={{ insured_value: "Insured value", claims: "How to claim" }} />
      </Section>
      <Section id="services" title="What each service includes" note="Shown on the Services page, quotes and the agreement.">
        <ServicesEditor value={services} labels={SERVICE_LABEL} readOnly={ro} />
      </Section>
      <Section id="port" title="Port free days" note="Drive the port clock and warnings. Storage (terminal), demurrage (shipping line) and detention (empty container) are tracked separately.">
        <PortTimesEditor value={pt} readOnly={ro} />
      </Section>
      <Section id="sailings" title="Next sailings" note="Shown on the quote page so clients know roughly when their car can leave.">
        <SailingsEditor sailings={sailings} note={note} readOnly={ro} />
      </Section>
      <Section id="policies" title="Policies" note="Refund, cancellation, savings, extra charges, exchange rate after the hold date, complaints. Have a lawyer review before launch.">
        <PoliciesEditor value={policies} readOnly={ro} />
      </Section>
      <Section id="gates" title="Stage gates" note="What must be in before a stage can be completed. Staff with override rights can pass a gate with a written reason, which is logged and sent to the owner.">
        <GatesEditor
          value={gates}
          readOnly={ro}
          services={ALL_SERVICES.map((s) => ({
            service: s,
            label: SERVICE_LABEL[s],
            stages: stagesFor(s),
            defaults: defaultGates(s) as Record<string, Gate>,
            docKinds: docChecklist(s).map((d) => ({ kind: d.kind, label: d.label })),
          }))}
        />
      </Section>
      <Section id="reviews" title="Client reviews" note="Only genuine reviews from real clients, with their permission. Shown on the homepage once there is at least one.">
        <TestimonialsEditor value={testimonials} readOnly={ro} />
      </Section>
    </div>
  );
}
