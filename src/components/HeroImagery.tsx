import { BASE_PATH } from "@/lib/links";

/** Photos shipped with the site (public/images/band/<name>-{640,1024}.webp), with where each crop is centred. */
const BUILTIN = [
  { name: "roro-deck", pos: "45% 55%" }, // cars and vans on a RoRo deck
  { name: "ship-at-sea", pos: "40% 40%" }, // container ship at sea
  { name: "tow-truck", pos: "18% 55%" }, // car on a flatbed tow truck
] as const;

function Photo({ uploaded, i, className, sizes }: { uploaded?: string; i: number; className: string; sizes: string }) {
  const b = BUILTIN[i];
  const base = `${BASE_PATH}/images/band/${b.name}`;
  return uploaded ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${BASE_PATH}/site-images/${uploaded}`} alt="" loading="lazy" className={`${className} object-cover`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${base}-1024.webp`}
      srcSet={`${base}-640.webp 640w, ${base}-1024.webp 1024w`}
      sizes={sizes}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ objectPosition: b.pos }}
      className={`${className} object-cover`}
    />
  );
}

/** Port, vessel and delivery photos beside "We handle the hard part at the port".
 *  `uploaded` are photo names from Staff > Wording > Homepage photos; they replace the built-in photos. */
export function HeroImagery({ uploaded }: { uploaded?: { port: string; vessel: string; car: string } }) {
  const up = uploaded ? [uploaded.port, uploaded.vessel, uploaded.car] : [];
  return (
    <div className="grid grid-cols-[1.4fr_1fr] grid-rows-2 gap-2" aria-hidden>
      <Photo uploaded={up[0]} i={0} sizes="(min-width: 1024px) 400px, 58vw" className="row-span-2 size-full min-h-64 rounded-2xl bg-[#1b3a66] lg:min-h-80" />
      <Photo uploaded={up[1]} i={1} sizes="(min-width: 1024px) 290px, 40vw" className="size-full min-h-28 rounded-2xl bg-[#0e5f7a] lg:min-h-38" />
      <Photo uploaded={up[2]} i={2} sizes="(min-width: 1024px) 290px, 40vw" className="size-full min-h-28 rounded-2xl bg-[#4a5a72] lg:min-h-38" />
    </div>
  );
}
