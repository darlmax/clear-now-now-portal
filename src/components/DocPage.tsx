export function DocPage({ kicker, title, draft, children }: { kicker: string; title: string; draft?: boolean; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="label-muted">{kicker}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {draft && (
        <p className="mt-4 rounded-xl bg-amber/15 px-4 py-3 text-sm">
          <b>Draft.</b> This wording is a placeholder for review by a Nigerian lawyer before launch. Items marked [to confirm] are not final.
        </p>
      )}
      <div className="prose-cnn mt-6 flex flex-col gap-4 text-[15px] leading-relaxed [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-extrabold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </div>
  );
}
