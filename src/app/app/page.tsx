import Link from "next/link";
import { InstallButton } from "@/components/InstallButton";
import { RichText } from "@/components/RichText";
import { BASE_PATH } from "@/lib/links";
import { pagesText } from "@/lib/wording";

export const metadata = { title: "Get the app" };

/** Small drawings of what the client taps, so the steps are easy to follow. */
function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}
function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  );
}
function AddIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function Phone({ title, icons, text }: { title: string; icons: React.ReactNode[]; text: string }) {
  return (
    <section className="card flex flex-col gap-3 p-5">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <div className="flex items-center gap-2 text-navy">
        {icons.map((ic, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span className="text-ink-2">→</span>}
            <span className="grid size-11 place-items-center rounded-xl bg-mist">{ic}</span>
          </span>
        ))}
        <span className="text-ink-2">→</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${BASE_PATH}/icon-192.png`} alt="Clear Now Now app icon" className="size-11 rounded-xl" />
      </div>
      <div className="text-[15px] leading-relaxed [&_li]:ml-5 [&_li]:list-decimal [&_li]:py-0.5">
        <RichText text={text} />
      </div>
    </section>
  );
}

export default async function AppPage() {
  const t = await pagesText();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${BASE_PATH}/icon-192.png`} alt="" className="size-20 rounded-2xl shadow" />
        <div>
          <p className="label-muted">Clear Now Now app</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Get the app on your phone</h1>
          <p className="mt-2 max-w-2xl text-ink-2">{t.app_intro}</p>
        </div>
      </div>
      <InstallButton />
      <div className="grid gap-4 md:grid-cols-2">
        <Phone title="Android phone" icons={[<DotsIcon key="d" />, <AddIcon key="a" />]} text={t.app_android} />
        <Phone title="iPhone" icons={[<ShareIcon key="s" />, <AddIcon key="a" />]} text={t.app_iphone} />
      </div>
      <p className="text-sm text-ink-2">{t.app_note}</p>
      <p className="text-sm">
        <Link href="/quote" className="font-bold text-sea underline">
          Get an instant quote
        </Link>{" "}
        or{" "}
        <Link href="/login" className="font-bold text-sea underline">
          sign in to track your shipments
        </Link>
        .
      </p>
    </div>
  );
}
