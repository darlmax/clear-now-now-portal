"use client";
import { useActionState, useState, useTransition } from "react";
import { saveConfigAction, uploadSiteImageAction } from "@/app/actions/settings";
import { Status } from "@/components/AdminControls";
import type { HomepageText, MessagesText, PagesText, QuoteText } from "@/lib/content-defaults";
import type { ContentOverrides } from "@/lib/content";
import type { ConfigShape } from "@/lib/settings";
import type { PayStage, Service } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;

function useSave<K extends keyof ConfigShape>(key: K) {
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  return { msg, pending, save: (v: ConfigShape[K]) => start(async () => setMsg(await saveConfigAction(key, v))) };
}

function SaveBar({ msg, pending, onSave, readOnly, onReset }: { msg: R; pending: boolean; onSave: () => void; readOnly: boolean; onReset?: () => void }) {
  if (readOnly) return <p className="text-xs text-ink-2">Only the owner can change this.</p>;
  return (
    <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/95 p-2 shadow-sm">
      <button type="button" className="btn-primary !py-2" disabled={pending} onClick={onSave}>
        {pending ? "Saving…" : "Save"}
      </button>
      {onReset && (
        <button type="button" className="btn-ghost !py-2 text-xs" onClick={onReset}>
          Back to the original wording
        </button>
      )}
      <Status s={msg} />
    </div>
  );
}

const pretty = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function Field({ label, value, onChange, long, placeholder, readOnly }: { label: string; value: string; onChange: (v: string) => void; long?: boolean; placeholder?: string; readOnly: boolean }) {
  return (
    <label className="field">
      {label}
      {long ? (
        <textarea className="input" rows={Math.min(14, Math.max(2, Math.ceil(value.length / 90) + value.split("\n").length))} value={value} placeholder={placeholder} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input" value={value} placeholder={placeholder} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

/** A list of rows (tiles, promises, cards...) with add, remove and move up. */
function ListEditor<T extends Record<string, unknown>>({ items, setItems, blank, render, readOnly, addLabel }: { items: T[]; setItems: (v: T[]) => void; blank: T; render: (it: T, set: (v: T) => void) => React.ReactNode; readOnly: boolean; addLabel: string }) {
  const put = (i: number, v: T) => setItems(items.map((x, j) => (j === i ? v : x)));
  return (
    <div className="flex flex-col gap-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-line p-3">
          <div className="grid gap-2 sm:grid-cols-2">{render(it, (v) => put(i, v))}</div>
          {!readOnly && (
            <div className="mt-2 flex gap-3 text-xs font-bold">
              {i > 0 && (
                <button type="button" className="text-sea" onClick={() => setItems([...items.slice(0, i - 1), it, items[i - 1], ...items.slice(i + 1)])}>
                  Move up
                </button>
              )}
              <button type="button" className="text-danger" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          )}
        </div>
      ))}
      {!readOnly && (
        <button type="button" className="btn-ghost self-start !py-2 text-sm" onClick={() => setItems([...items, { ...blank }])}>
          + {addLabel}
        </button>
      )}
    </div>
  );
}

const HOME_LABELS: Partial<Record<keyof HomepageText, string>> = {
  kicker: "Small name above the headline",
  tagline: "Tagline",
  headline: "Main headline",
  subline: "Text under the headline",
  cta_quote: "Main button",
  cta_track: "Second button",
  hero_note: "Small note under the buttons",
  card_caption: "Caption on the sample tracking card in the banner",
  gallery_kicker: "Photo band small label",
  gallery_heading: "Photo band heading",
  gallery_text: "Photo band text",
  how_heading: "How it works page: heading",
  how_intro: "How it works page: intro",
  how_example: "How it works page: worked-example note",
  journey_heading: "Journey section heading",
  journey_text: "Journey section text",
  tiles_heading: "Heading above the service tiles",
  services_heading: "Heading above the service cards",
  services_intro: "Text under that heading",
  cargo_strip: "Container cargo strip",
  stages_heading: "Stages heading",
  stages_text: "Stages text",
  targets_note: "Small print on timelines",
  money_heading: "Where your money goes: heading",
  money_text: "Where your money goes: text",
  trust_heading: "Heading above company details",
  reviews_heading: "Heading above client reviews",
  cta_heading: "Bottom call to action heading",
  cta_text: "Bottom call to action text",
};

export function HomepageEditor({ value, defaults, readOnly }: { value: HomepageText; defaults: HomepageText; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const { msg, pending, save } = useSave("homepage");
  const set = <K extends keyof HomepageText>(k: K, x: HomepageText[K]) => setV({ ...v, [k]: x });
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(HOME_LABELS) as (keyof HomepageText)[]).map((k) => (
          <Field key={k} label={HOME_LABELS[k]!} value={(v[k] as string) ?? ""} placeholder={defaults[k] as string} long={((defaults[k] as string) ?? "").length > 70} readOnly={readOnly} onChange={(x) => set(k, x as never)} />
        ))}
      </div>
      <div>
        <h3 className="font-extrabold">Banner photos</h3>
        <p className="mb-2 text-xs text-ink-2">
          Real photos that slowly fade from one to the next behind the headline. Paste a web address of a photo you are licensed to use (for example from Unsplash), or upload your own in the Photos section below, which then shows first. Wide photos of at least 1600 px look best.
        </p>
        <ListEditor
          items={v.hero_photos}
          setItems={(x) => set("hero_photos", x)}
          blank={{ url: "", credit: "" }}
          addLabel="Add a banner photo"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Photo web address" value={t.url} onChange={(x) => s({ ...t, url: x.trim() })} readOnly={readOnly} />
              <Field label="Credit or note (for your records)" value={t.credit} onChange={(x) => s({ ...t, credit: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Numbers under the banner</h3>
        <ListEditor
          items={v.stats}
          setItems={(x) => set("stats", x)}
          blank={{ value: "", label: "" }}
          addLabel="Add a number"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Number or short figure" value={t.value} onChange={(x) => s({ ...t, value: x })} readOnly={readOnly} />
              <Field label="What it means" value={t.label} onChange={(x) => s({ ...t, label: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Journey steps (US to your door)</h3>
        <ListEditor
          items={v.journey}
          setItems={(x) => set("journey", x)}
          blank={{ title: "", text: "" }}
          addLabel="Add a step"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Step" value={t.title} onChange={(x) => s({ ...t, title: x })} readOnly={readOnly} />
              <Field label="Text" long value={t.text} onChange={(x) => s({ ...t, text: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">How it works page: what we move</h3>
        <ListEditor
          items={v.how_cargo}
          setItems={(x) => set("how_cargo", x)}
          blank={{ title: "", text: "", link: "/cargo" }}
          addLabel="Add a kind of cargo"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Title" value={t.title} onChange={(x) => s({ ...t, title: x })} readOnly={readOnly} />
              <Field label="Link" value={t.link} onChange={(x) => s({ ...t, link: x })} readOnly={readOnly} />
              <Field label="Text" long value={t.text} onChange={(x) => s({ ...t, text: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">How it works page: steps (what you do, what we do)</h3>
        <ListEditor
          items={v.how_steps}
          setItems={(x) => set("how_steps", x)}
          blank={{ title: "", you: "", we: "" }}
          addLabel="Add a step"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Step" value={t.title} onChange={(x) => s({ ...t, title: x })} readOnly={readOnly} />
              <span />
              <Field label="What you do" long value={t.you} onChange={(x) => s({ ...t, you: x })} readOnly={readOnly} />
              <Field label="What we do" long value={t.we} onChange={(x) => s({ ...t, we: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">How it works page: questions and answers</h3>
        <ListEditor
          items={v.how_faqs}
          setItems={(x) => set("how_faqs", x)}
          blank={{ q: "", a: "" }}
          addLabel="Add a question"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Question" value={t.q} onChange={(x) => s({ ...t, q: x })} readOnly={readOnly} />
              <Field label="Answer" long value={t.a} onChange={(x) => s({ ...t, a: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Service tiles (&ldquo;What would you like us to handle?&rdquo;)</h3>
        <p className="mb-2 text-xs text-ink-2">Link examples: /quote?service=full, /quote?service=clear_only, /cargo?service=clear_only. Icon is an emoji.</p>
        <ListEditor
          items={v.tiles}
          setItems={(x) => set("tiles", x)}
          blank={{ title: "", sub: "", link: "/quote", icon: "🚗" }}
          addLabel="Add a tile"
          readOnly={readOnly}
          render={(t, s) => (
            <>
              <Field label="Title" value={t.title} onChange={(x) => s({ ...t, title: x })} readOnly={readOnly} />
              <Field label="Small text" value={t.sub} onChange={(x) => s({ ...t, sub: x })} readOnly={readOnly} />
              <Field label="Link" value={t.link} onChange={(x) => s({ ...t, link: x })} readOnly={readOnly} />
              <Field label="Icon" value={t.icon} onChange={(x) => s({ ...t, icon: x })} readOnly={readOnly} />
              <Field label="Photo (builtin:port-dusk, terminal-night, ship-berth-dusk, roro-deck, ship-at-sea, tow-truck, or an https address)" value={t.photo ?? ""} onChange={(x) => s({ ...t, photo: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Service cards</h3>
        <ListEditor
          items={v.service_cards}
          setItems={(x) => set("service_cards", x)}
          blank={{ title: "", sub: "", link: "/quote", items: [] }}
          addLabel="Add a card"
          readOnly={readOnly}
          render={(c, s) => (
            <>
              <Field label="Title" value={c.title} onChange={(x) => s({ ...c, title: x })} readOnly={readOnly} />
              <Field label="Link" value={c.link} onChange={(x) => s({ ...c, link: x })} readOnly={readOnly} />
              <Field label="Short description" value={c.sub} onChange={(x) => s({ ...c, sub: x })} readOnly={readOnly} />
              <Field label="What's included (one per line)" long value={c.items.join("\n")} onChange={(x) => s({ ...c, items: x.split("\n") })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Promises (beside the stages)</h3>
        <ListEditor
          items={v.promises}
          setItems={(x) => set("promises", x)}
          blank={{ title: "", text: "" }}
          addLabel="Add a promise"
          readOnly={readOnly}
          render={(p, s) => (
            <>
              <Field label="Title" value={p.title} onChange={(x) => s({ ...p, title: x })} readOnly={readOnly} />
              <Field label="Text" long value={p.text} onChange={(x) => s({ ...p, text: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Where your money goes (points)</h3>
        <ListEditor
          items={v.money_points}
          setItems={(x) => set("money_points", x)}
          blank={{ title: "", text: "" }}
          addLabel="Add a point"
          readOnly={readOnly}
          render={(p, s) => (
            <>
              <Field label="Title" value={p.title} onChange={(x) => s({ ...p, title: x })} readOnly={readOnly} />
              <Field label="Text" long value={p.text} onChange={(x) => s({ ...p, text: x })} readOnly={readOnly} />
            </>
          )}
        />
      </div>
      <SaveBar
        msg={msg}
        pending={pending}
        readOnly={readOnly}
        onSave={() => save({ ...v, service_cards: v.service_cards.map((c) => ({ ...c, items: c.items.map((i) => i.trim()).filter(Boolean) })) })}
        onReset={() => setV({ ...defaults, images: v.images })}
      />
    </div>
  );
}

/** Photos shipped with the site for the port photo band (see HeroImagery). */
const BAND_DEFAULT: Record<string, string> = { port: "roro-deck", vessel: "ship-at-sea", car: "tow-truck" };

function PhotoSlot({ slot, label, current, readOnly, base }: { slot: "hero" | "port" | "vessel" | "car"; label: string; current: string; readOnly: boolean; base: string }) {
  const [s, act, pending] = useActionState(uploadSiteImageAction, undefined);
  return (
    <div className="rounded-xl border border-line p-3 text-sm">
      <p className="font-bold">{label}</p>
      {current ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${base}/site-images/${current}`} alt="" className="mt-2 h-28 w-full rounded-lg object-cover" />
      ) : (
        BAND_DEFAULT[slot] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${base}/images/band/${BAND_DEFAULT[slot]}-640.webp`} alt="Built-in photo" className="mt-2 h-28 w-full rounded-lg object-cover" />
        ) : (
          <p className="mt-2 grid h-28 place-items-center rounded-lg bg-mist text-xs text-ink-2">Built-in banner photos</p>
        )
      )}
      {!readOnly && (
        <form action={act} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="slot" value={slot} />
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp" className="text-xs" />
          <div className="flex gap-2">
            <button className="btn-primary !py-1.5 text-xs" disabled={pending}>
              {pending ? "Uploading…" : "Upload"}
            </button>
            {current && (
              <button className="btn-ghost !py-1.5 text-xs" name="clear" value="1" disabled={pending}>
                Remove
              </button>
            )}
          </div>
          <Status s={s} />
        </form>
      )}
    </div>
  );
}

export function PhotosEditor({ images, readOnly, base }: { images: HomepageText["images"]; readOnly: boolean; base: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <PhotoSlot slot="hero" label="Banner background (wide, at least 1600 px)" current={images.hero} readOnly={readOnly} base={base} />
      <PhotoSlot slot="port" label="Large photo (port)" current={images.port} readOnly={readOnly} base={base} />
      <PhotoSlot slot="vessel" label="Small photo (vessel)" current={images.vessel} readOnly={readOnly} base={base} />
      <PhotoSlot slot="car" label="Small photo (car)" current={images.car} readOnly={readOnly} base={base} />
    </div>
  );
}

type StageRow = { key: string; no: number; title: string; proof: string; hint?: string; days: number };
type PayRow = { title: string; short: string; covers: string };
type DocRow = { okey: string; label: string; required: boolean };

/** Service names, stage wording, payment names and the document checklist. Blank = original wording. */
export function ContentEditor({
  value,
  services,
  serviceLabels,
  stages,
  pay,
  docs,
  readOnly,
}: {
  value: ContentOverrides;
  services: Service[];
  serviceLabels: Record<Service, string>;
  stages: Record<Service, StageRow[]>;
  pay: Record<Service, Record<PayStage, PayRow>>;
  docs: { ship: DocRow[]; clear: DocRow[]; cargo: DocRow[] };
  readOnly: boolean;
}) {
  const [v, setV] = useState<ContentOverrides>(value);
  const [svc, setSvc] = useState<Service>(services[0]);
  const { msg, pending, save } = useSave("content");
  const stageO = v.stages?.[svc] ?? {};
  const payO = v.pay?.[svc] ?? {};
  const setStage = (key: string, field: string, x: string) => {
    const cur = { ...(stageO[key] ?? {}), [field]: field === "days" ? (x === "" ? undefined : Math.max(0, Number(x) || 0)) : x };
    setV({ ...v, stages: { ...v.stages, [svc]: { ...stageO, [key]: cur } } });
  };
  const setPay = (n: PayStage, field: keyof PayRow, x: string) => setV({ ...v, pay: { ...v.pay, [svc]: { ...payO, [n]: { ...(payO[n] ?? {}), [field]: x } } } });
  const setDoc = (okey: string, field: "label" | "required", x: string | boolean | undefined) => setV({ ...v, docs: { ...v.docs, [okey]: { ...(v.docs?.[okey] ?? {}), [field]: x } } });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="mb-2 font-extrabold">Service names</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <Field key={s} label={serviceLabels[s]} value={v.services?.[s]?.label ?? ""} placeholder={serviceLabels[s]} readOnly={readOnly} onChange={(x) => setV({ ...v, services: { ...v.services, [s]: { ...(v.services?.[s] ?? {}), label: x } } })} />
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Stages and payments for</h3>
        <div className="flex flex-wrap gap-2">
          {services.map((s) => (
            <button key={s} type="button" onClick={() => setSvc(s)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${svc === s ? "bg-navy text-white" : "bg-mist"}`}>
              {serviceLabels[s]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-2">The order of stages, who acts and which bill each stage raises are fixed by the workflow. Here you change what clients read and the typical days used for estimated dates. Grey text is the original wording, used when a box is empty.</p>
        <div className="mt-3 flex flex-col gap-3">
          {stages[svc].map((st) => (
            <div key={st.key} className="rounded-xl border border-line p-3">
              <p className="mb-2 text-xs font-extrabold text-ink-2 uppercase">Stage {st.no}</p>
              <div className="grid gap-2 sm:grid-cols-[2fr_2fr_90px]">
                <Field label="Title" value={stageO[st.key]?.title ?? ""} placeholder={st.title} readOnly={readOnly} onChange={(x) => setStage(st.key, "title", x)} />
                <Field label="Proof shown when done" value={stageO[st.key]?.proof ?? ""} placeholder={st.proof} readOnly={readOnly} onChange={(x) => setStage(st.key, "proof", x)} />
                <Field label="Typical days" value={stageO[st.key]?.days?.toString() ?? ""} placeholder={String(st.days)} readOnly={readOnly} onChange={(x) => setStage(st.key, "days", x)} />
              </div>
              <div className="mt-2">
                <Field label="Note to the client under this stage" value={stageO[st.key]?.hint ?? ""} placeholder={st.hint ?? "(none)"} readOnly={readOnly} onChange={(x) => setStage(st.key, "hint", x)} />
              </div>
            </div>
          ))}
        </div>
        <h3 className="mt-5 mb-2 font-extrabold">Payment names for {serviceLabels[svc]}</h3>
        <div className="flex flex-col gap-3">
          {([1, 2, 3, 4] as PayStage[]).map((n) => (
            <div key={n} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-3">
              <Field label={`Payment ${n} name`} value={payO[n]?.title ?? ""} placeholder={pay[svc][n].title} readOnly={readOnly} onChange={(x) => setPay(n, "title", x)} />
              <Field label="Short name" value={payO[n]?.short ?? ""} placeholder={pay[svc][n].short} readOnly={readOnly} onChange={(x) => setPay(n, "short", x)} />
              <Field label="What it covers" value={payO[n]?.covers ?? ""} placeholder={pay[svc][n].covers} readOnly={readOnly} onChange={(x) => setPay(n, "covers", x)} />
            </div>
          ))}
        </div>
      </div>
      {(["ship", "clear", "cargo"] as const).map((list) => (
        <div key={list}>
          <h3 className="mb-2 font-extrabold">{list === "ship" ? "Documents asked for when we ship a vehicle" : list === "clear" ? "Documents asked for clearing a vehicle" : "Documents asked for containers and general cargo"}</h3>
          <div className="flex flex-col gap-2">
            {docs[list].map((d) => {
              const o = v.docs?.[d.okey] ?? {};
              return (
                <div key={d.okey} className="grid items-end gap-2 sm:grid-cols-[1fr_170px]">
                  <Field label={d.okey.replace("clear:", "")} value={o.label ?? ""} placeholder={d.label} readOnly={readOnly} onChange={(x) => setDoc(d.okey, "label", x)} />
                  <label className="field">
                    Required?
                    <select className="input" disabled={readOnly} value={o.required === undefined ? "" : o.required ? "yes" : "no"} onChange={(e) => setDoc(d.okey, "required", e.target.value === "" ? undefined : e.target.value === "yes")}>
                      <option value="">Original ({d.required ? "yes" : "no"})</option>
                      <option value="yes">Required</option>
                      <option value="no">Optional</option>
                    </select>
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <SaveBar msg={msg} pending={pending} readOnly={readOnly} onSave={() => save(v)} onReset={() => setV({})} />
    </div>
  );
}

export function QuoteTextEditor({ value, defaults, serviceLabels, readOnly }: { value: QuoteText; defaults: QuoteText; serviceLabels: Record<Service, string>; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const { msg, pending, save } = useSave("quote_text");
  const keys = ["heading", "intro", "clearing_note", "empty_title", "empty_text"] as const;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((k) => (
          <Field key={k} label={pretty(k)} value={v[k]} placeholder={defaults[k]} long={defaults[k].length > 70} readOnly={readOnly} onChange={(x) => setV({ ...v, [k]: x })} />
        ))}
      </div>
      <div>
        <h3 className="mb-2 font-extrabold">Line under each service choice</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(defaults.service_subs) as Service[]).map((s) => (
            <Field key={s} label={serviceLabels[s]} value={v.service_subs[s] ?? ""} placeholder={defaults.service_subs[s]} readOnly={readOnly} onChange={(x) => setV({ ...v, service_subs: { ...v.service_subs, [s]: x } })} />
          ))}
        </div>
      </div>
      <Field label="Small print under every quote (one point per line)" long value={v.disclaimers.join("\n")} readOnly={readOnly} onChange={(x) => setV({ ...v, disclaimers: x.split("\n") })} />
      <SaveBar msg={msg} pending={pending} readOnly={readOnly} onSave={() => save({ ...v, disclaimers: v.disclaimers.map((d) => d.trim()).filter(Boolean) })} onReset={() => setV(defaults)} />
    </div>
  );
}

const PAGE_LABELS: Record<keyof PagesText, string> = {
  about_intro: "About us: opening text",
  about_how: "About us: how we work",
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  signup_intro: "Create account page: intro",
  cargo_intro: "Container cargo page: intro",
  nav_shipments: "Top menu: link to the client's shipments",
  app_intro: "Get the app page: intro",
  app_android: "Get the app page: Android steps",
  app_iphone: "Get the app page: iPhone steps",
  app_note: "Get the app page: note at the bottom",
};

export function PagesEditor({ value, defaults, readOnly }: { value: PagesText; defaults: PagesText; readOnly: boolean }) {
  const [v, setV] = useState(value);
  const { msg, pending, save } = useSave("pages");
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink-2">
        Start a line with <b>## </b> for a heading and <b>- </b> for a bullet point. Leave a blank line between paragraphs. These words are filled in from Settings: {"{legal_name} {email} {phone} {address} {retention_days} {agreement_version}"}, and any policy as {"{policy:refund} {policy:cancellation} {policy:extra_charges} {policy:fx_after_hold} {policy:complaints}"}. Keep [to confirm] in the text until a lawyer has approved it: the page shows a draft notice while it is there.
      </p>
      {(Object.keys(PAGE_LABELS) as (keyof PagesText)[]).map((k) => (
        <Field key={k} label={PAGE_LABELS[k]} long value={v[k]} placeholder={defaults[k]} readOnly={readOnly} onChange={(x) => setV({ ...v, [k]: x })} />
      ))}
      <SaveBar msg={msg} pending={pending} readOnly={readOnly} onSave={() => save(v)} onReset={() => setV(defaults)} />
    </div>
  );
}

export function MessagesEditor({ value, defaults, help, readOnly }: { value: MessagesText; defaults: MessagesText; help: Record<string, string>; readOnly: boolean }) {
  const [v, setV] = useState<MessagesText>({ ...value, templates: { ...defaults.templates, ...value.templates } });
  const { msg, pending, save } = useSave("messages");
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg bg-mist px-3 py-2 text-xs text-ink-2">Words in {"{braces}"} are filled in for each client. The subject is used for emails and as the SMS/WhatsApp heading. A word that doesn&apos;t exist stays as typed, so check the preview in the message log after a test send (Staff &gt; System check).</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Email greeting ({name}, {first_name})" value={v.email_greeting} placeholder={defaults.email_greeting} readOnly={readOnly} onChange={(x) => setV({ ...v, email_greeting: x })} />
        <Field label="SMS starts with" value={v.sms_prefix} placeholder={defaults.sms_prefix} readOnly={readOnly} onChange={(x) => setV({ ...v, sms_prefix: x })} />
        <Field label="Email footer ({link})" long value={v.email_footer} placeholder={defaults.email_footer} readOnly={readOnly} onChange={(x) => setV({ ...v, email_footer: x })} />
      </div>
      {Object.keys(defaults.templates).map((k) => (
        <div key={k} className="rounded-xl border border-line p-3">
          <p className="text-xs font-bold text-ink-2">{help[k] ?? k}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_2fr]">
            <Field label="Subject" value={v.templates[k]?.subject ?? ""} placeholder={defaults.templates[k].subject} readOnly={readOnly} onChange={(x) => setV({ ...v, templates: { ...v.templates, [k]: { ...v.templates[k], subject: x } } })} />
            <Field label="Message" long value={v.templates[k]?.text ?? ""} placeholder={defaults.templates[k].text} readOnly={readOnly} onChange={(x) => setV({ ...v, templates: { ...v.templates, [k]: { ...v.templates[k], text: x } } })} />
          </div>
        </div>
      ))}
      <SaveBar msg={msg} pending={pending} readOnly={readOnly} onSave={() => save(v)} onReset={() => setV(defaults)} />
    </div>
  );
}
