import fs from "node:fs";
import path from "node:path";
import { BASE_PATH } from "@/lib/links";

const PHOTOS = ["hero-port.jpg", "hero-vessel.jpg", "hero-car.jpg"] as const;

function has(name: string) {
  try {
    return fs.existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images", name));
  } catch {
    return false;
  }
}

/** Port, vessel and car imagery. Uses licensed photos from public/images when present, else brand illustrations. */
function Tile({ src, children, className }: { src: string | null; children: React.ReactNode; className: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={`${className} object-cover`} />
  ) : (
    <div className={className}>{children}</div>
  );
}

/** `uploaded` are photo names from Staff > Wording; they win over files in public/images. */
export function HeroImagery({ uploaded }: { uploaded?: { port: string; vessel: string; car: string } }) {
  const up = uploaded ? [uploaded.port, uploaded.vessel, uploaded.car] : [];
  const photos = PHOTOS.map((p, i) => (up[i] ? `${BASE_PATH}/site-images/${up[i]}` : has(p) ? `${BASE_PATH}/images/${p}` : null));
  return (
    <div className="grid grid-cols-[1.4fr_1fr] grid-rows-2 gap-2" aria-hidden>
      <Tile src={photos[0]} className="row-span-2 min-h-64 overflow-hidden rounded-2xl bg-[#1b3a66]">
        <svg viewBox="0 0 300 300" className="size-full" preserveAspectRatio="xMidYMid slice">
          <rect width="300" height="300" fill="#7fb2e5" />
          <rect y="170" width="300" height="130" fill="#c9d3df" />
          {[30, 110, 190].map((x) => (
            <g key={x} stroke="#ffb020" strokeWidth="5" fill="none">
              <path d={`M${x} 170 V60 H${x + 70}`} />
              <path d={`M${x + 10} 60 L${x} 90`} />
              <path d={`M${x + 55} 60 V95`} strokeWidth="2" />
            </g>
          ))}
          {Array.from({ length: 5 }).map((_, row) =>
            Array.from({ length: 6 }).map((__, col) => (
              <g key={`${row}-${col}`} transform={`translate(${12 + col * 48 + row * 6} ${185 + row * 22})`}>
                <rect width="38" height="12" rx="4" fill={["#0a1f3d", "#14305a", "#ffffff", "#4a5a72"][(row + col) % 4]} />
                <circle cx="9" cy="13" r="3" fill="#111" />
                <circle cx="29" cy="13" r="3" fill="#111" />
              </g>
            )),
          )}
        </svg>
      </Tile>
      <Tile src={photos[1]} className="min-h-28 overflow-hidden rounded-2xl bg-[#0e5f7a]">
        <svg viewBox="0 0 200 120" className="size-full" preserveAspectRatio="xMidYMid slice">
          <rect width="200" height="120" fill="#0e6f8f" />
          <path d="M20 70 H180 L165 95 H35 Z" fill="#0a1f3d" />
          {Array.from({ length: 7 }).map((_, i) => (
            <rect key={i} x={36 + i * 18} y={48} width="16" height="22" fill={["#00a65a", "#ffb020", "#c62828", "#1d5fa8"][i % 4]} />
          ))}
          <rect x="150" y="34" width="18" height="36" fill="#fff" />
        </svg>
      </Tile>
      <Tile src={photos[2]} className="min-h-28 overflow-hidden rounded-2xl bg-[#e9eef4]">
        <svg viewBox="0 0 200 120" className="size-full" preserveAspectRatio="xMidYMid slice">
          <rect width="200" height="120" fill="#f6d7a7" />
          <rect y="88" width="200" height="32" fill="#4a5a72" />
          <rect x="20" y="70" width="160" height="14" fill="#c62828" />
          <circle cx="45" cy="92" r="9" fill="#111" />
          <circle cx="155" cy="92" r="9" fill="#111" />
          <path d="M55 70 C60 50 80 44 100 44 H125 C140 44 150 55 158 70 Z" fill="#0a1f3d" />
          <circle cx="75" cy="70" r="7" fill="#222" />
          <circle cx="140" cy="70" r="7" fill="#222" />
        </svg>
      </Tile>
    </div>
  );
}
