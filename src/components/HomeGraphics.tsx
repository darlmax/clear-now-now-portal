import type { JourneyStep } from "@/lib/content-defaults";
import type { StageDef } from "@/lib/stages";

/** A sample file as clients see it in their portal, floating over the hero banner. */
export function TrackingCard({ stages, caption }: { stages: StageDef[]; caption: string }) {
  const sailed = stages.findIndex((s) => s.key === "sailed");
  const at = sailed > 0 ? sailed : Math.min(5, stages.length - 2);
  const done = stages.slice(Math.max(0, at - 3), at + 1);
  const next = stages[at + 1];
  return (
    <div className="cnn-float relative w-full max-w-sm">
      <div className="absolute -inset-3 -z-10 rounded-[28px] bg-green/20 blur-2xl" />
      <div className="rounded-3xl border border-white/15 bg-white/95 p-5 text-navy shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold tracking-wider text-ink-2 uppercase">CNN-2026-000148</p>
            <p className="font-extrabold">2019 Toyota Camry</p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-green/10 px-2.5 py-1 text-xs font-bold text-green">
            <span className="relative flex size-2">
              <span className="cnn-ping absolute inline-flex size-full rounded-full bg-green" />
              <span className="relative inline-flex size-2 rounded-full bg-green" />
            </span>
            On track
          </span>
        </div>
        <ol className="mt-4 flex flex-col gap-2.5 text-sm">
          {done.map((s, i) => (
            <li key={s.key} className="cnn-rise flex items-center gap-2.5" style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-green text-xs font-extrabold text-white">✓</span>
              <span className="flex-1">{s.title}</span>
              <span className="text-[11px] font-bold text-ink-2">Proof ✓</span>
            </li>
          ))}
          {next && (
            <li className="cnn-rise flex items-center gap-2.5" style={{ animationDelay: `${0.3 + done.length * 0.25}s` }}>
              <span className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-amber text-[10px] font-extrabold text-amber">{next.no}</span>
              <span className="flex-1 font-bold">{next.title}</span>
            </li>
          )}
        </ol>
        <div className="mt-4">
          <div className="flex justify-between text-[11px] font-bold text-ink-2">
            <span>At sea</span>
            <span>Lagos in about 9 days</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-mist">
            <div className="cnn-fill h-full rounded-full bg-gradient-to-r from-sea to-green" style={{ width: "68%" }} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-mist p-2.5">
            <p className="font-bold text-ink-2">Payment 2</p>
            <p className="font-extrabold text-green">Paid · receipt ✓</p>
          </div>
          <div className="rounded-xl bg-mist p-2.5">
            <p className="font-bold text-ink-2">Next bill</p>
            <p className="font-extrabold">On arrival</p>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-white/60">{caption}</p>
    </div>
  );
}

const ICONS = [
  // tow truck
  <svg key="t" viewBox="0 0 48 48" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 32V20h14l6 8h8v4" />
    <path d="M32 28h8l4 4v4H4v-4" />
    <circle cx="13" cy="37" r="4" />
    <circle cx="35" cy="37" r="4" />
  </svg>,
  // ship
  <svg key="s" viewBox="0 0 48 48" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 30h36l-5 9H11z" />
    <path d="M12 30V16h24v14" />
    <path d="M18 21h12M18 25h12" />
    <path d="M4 44c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2" />
  </svg>,
  // customs stamp / port crane
  <svg key="c" viewBox="0 0 48 48" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 42V8h4v34M10 8h30M30 8v8" />
    <rect x="25" y="16" width="10" height="7" rx="1" />
    <path d="M4 42h40" />
    <path d="M20 34l4 4 8-9" />
  </svg>,
  // house with key
  <svg key="h" viewBox="0 0 48 48" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 22L24 8l18 14" />
    <path d="M10 19v21h28V19" />
    <circle cx="21" cy="30" r="3.5" />
    <path d="M24.5 30H31v4" />
  </svg>,
];

/** US to Lagos route: a dashed line with a ship that keeps moving along it, and the four steps. */
export function Journey({ steps }: { steps: JourneyStep[] }) {
  return (
    <div className="relative">
      <svg viewBox="0 0 1000 60" className="absolute top-[34px] left-0 hidden h-[60px] w-full md:block" preserveAspectRatio="none" aria-hidden>
        <path id="cnn-route" d="M60 30 C 300 -10, 700 70, 940 30" stroke="#1d5fa8" strokeWidth="3" fill="none" className="cnn-dash" opacity=".5" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="relative grid gap-6 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title + i} className="flex flex-col items-center text-center">
            <span className={`grid size-[68px] place-items-center rounded-2xl border-4 border-white shadow-lg ${["bg-navy text-white", "bg-sea text-white", "bg-amber text-navy", "bg-green text-white"][i % 4]}`}>
              {ICONS[i % ICONS.length]}
            </span>
            <span className="mt-3 text-[11px] font-extrabold tracking-wider text-ink-2 uppercase">Step {i + 1}</span>
            <p className="mt-0.5 text-lg font-extrabold">{s.title}</p>
            <p className="mt-1 max-w-[16rem] text-sm text-ink-2">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
