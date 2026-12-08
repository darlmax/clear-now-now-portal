import { BASE_PATH } from "@/lib/links";

/** Real photos behind the banner headline, cross-fading slowly with a gentle zoom. CSS only, no script. */
const SLIDE = 7; // seconds each photo is on screen

/** Photos shipped with the site: "builtin:port-dusk" → public/images/hero/port-dusk-<width>.webp */
const BUILTIN_W = [800, 1280, 1920, 2560];
const builtin = (url: string) => url.startsWith("builtin:") && /^[a-z0-9-]+$/.test(url.slice(8)) ? `${BASE_PATH}/images/hero/${url.slice(8)}` : null;

function sized(url: string, w: number) {
  const b = builtin(url);
  if (b) return `${b}-${w}.webp`;
  // Unsplash and Imgix-style CDNs resize on the fly, so phones get a small file.
  if (/^https:\/\/(images|plus)\.unsplash\.com\//.test(url)) {
    const u = url.split("?")[0];
    return `${u}?auto=format&fit=crop&q=70&w=${w}`;
  }
  return url;
}

export function HeroPhotos({ urls }: { urls: string[] }) {
  const list = urls.filter((u) => /^(https:\/\/|\/)/.test(u) || !!builtin(u)).slice(0, 6);
  if (!list.length) return null;
  const n = list.length;
  const total = n * SLIDE;
  const fade = (1.5 / total) * 100;
  const show = (SLIDE / total) * 100;
  const css =
    n > 1
      ? `@keyframes cnn-xfade{0%{opacity:0}${fade.toFixed(2)}%{opacity:1}${(show + fade).toFixed(2)}%{opacity:1}${Math.min(100, show + 2 * fade).toFixed(2)}%{opacity:0}100%{opacity:0}}` +
        `.cnn-slide{opacity:0;animation:cnn-xfade ${total}s linear infinite both}` +
        `.cnn-slide:first-of-type{opacity:1}` +
        `@media (prefers-reduced-motion:reduce){.cnn-slide{animation:none;opacity:0}.cnn-slide:first-of-type{opacity:1}}`
      : `.cnn-slide{opacity:1}`;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <style>{css}</style>
      {list.map((u, i) => (
        <div key={u + i} className="cnn-slide absolute inset-0" style={n > 1 ? { animationDelay: `${i === 0 ? -1.5 : i * SLIDE - 1.5}s` } : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sized(u, 1600)}
            srcSet={builtin(u) ? BUILTIN_W.map((w) => `${sized(u, w)} ${w}w`).join(", ") : /unsplash\.com/.test(u) ? `${sized(u, 800)} 800w, ${sized(u, 1280)} 1280w, ${sized(u, 1920)} 1920w` : undefined}
            sizes="100vw"
            alt=""
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : "low"}
            decoding="async"
            className="cnn-kenburns size-full object-cover"
          />
        </div>
      ))}
    </div>
  );
}
