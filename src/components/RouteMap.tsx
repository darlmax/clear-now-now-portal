/**
 * A simple route map: US port, across the Atlantic, Lagos port, then the door.
 * Each shipment is a dot placed by its stage (not live GPS: positions follow the stages our team records).
 */
export type RouteDot = { id: string; label: string; sub?: string; href?: string; pos: number; tone?: "warn" | "done" };

const W = 640;
const H = 240;
// Path: US port (left) curving over the ocean to Lagos (right), then a short road to the door.
const P0 = { x: 70, y: 150 };
const C = { x: 300, y: 20 };
const P1 = { x: 520, y: 150 };
const DOOR = { x: 600, y: 190 };
const SEA_END = 0.8; // share of the route that is the sea leg

function at(t: number) {
  if (t <= SEA_END) {
    const u = t / SEA_END;
    return { x: (1 - u) ** 2 * P0.x + 2 * (1 - u) * u * C.x + u ** 2 * P1.x, y: (1 - u) ** 2 * P0.y + 2 * (1 - u) * u * C.y + u ** 2 * P1.y };
  }
  const u = (t - SEA_END) / (1 - SEA_END);
  return { x: P1.x + (DOOR.x - P1.x) * u, y: P1.y + (DOOR.y - P1.y) * u };
}

export function RouteMap({ dots, title = "Where shipments are", note, dark = false }: { dots: RouteDot[]; title?: string; note?: string; dark?: boolean }) {
  const ink = dark ? "#FFFFFF" : "#0A1F3D";
  // Spread dots that share a spot so each can be seen.
  const seen = new Map<number, number>();
  const placed = dots.map((d) => {
    const k = Math.round(d.pos * 50);
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    const p = at(d.pos);
    return { ...d, x: p.x + (n % 4) * 9 - 13, y: p.y - Math.floor(n / 4) * 9 + (n % 2 ? 6 : -6) };
  });
  return (
    <figure className={`overflow-hidden rounded-2xl ${dark ? "bg-navy text-white" : "card"}`}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
        <span className="text-lg font-extrabold">{title}</span>
        <span className={`text-xs ${dark ? "text-white/60" : "text-ink-2"}`}>{note ?? "Placed by the stage our team has recorded, not live GPS."}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${title}: ${dots.length} shipment(s)`}>
        <defs>
          <linearGradient id="sea" x1="0" x2="1">
            <stop offset="0" stopColor="#1C6FB8" stopOpacity={dark ? 0.35 : 0.12} />
            <stop offset="1" stopColor="#00A65A" stopOpacity={dark ? 0.25 : 0.1} />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#sea)" />
        {/* coastlines, stylised */}
        <path d="M0,40 C30,70 40,110 30,150 C25,190 45,215 60,240 L0,240 Z" fill={ink} opacity={0.12} />
        <path d="M640,60 C600,90 560,110 545,140 C535,165 560,200 600,215 L640,220 Z" fill={ink} opacity={0.12} />
        <path d={`M${P0.x},${P0.y} Q${C.x},${C.y} ${P1.x},${P1.y}`} fill="none" stroke={ink} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="6 6" />
        <path d={`M${P1.x},${P1.y} L${DOOR.x},${DOOR.y}`} fill="none" stroke={ink} strokeOpacity={0.45} strokeWidth={2} />
        {[
          [P0, "US port"],
          [P1, "Lagos port"],
          [DOOR, "Your door"],
        ].map(([p, l]) => (
          <g key={l as string}>
            <circle cx={(p as typeof P0).x} cy={(p as typeof P0).y} r={7} fill={dark ? "#0A1F3D" : "#FFFFFF"} stroke={ink} strokeWidth={2} />
            <text x={(p as typeof P0).x} y={(p as typeof P0).y + 24} textAnchor="middle" fontSize={12} fontWeight={800} fill={ink}>
              {l as string}
            </text>
          </g>
        ))}
        <text x={300} y={80} textAnchor="middle" fontSize={11} fill={ink} opacity={0.5} fontStyle="italic">
          Atlantic Ocean
        </text>
        {placed.map((d) => {
          const dot = (
            <g key={d.id}>
              <title>{`${d.label}${d.sub ? ` · ${d.sub}` : ""}`}</title>
              <circle cx={d.x} cy={d.y} r={7} fill={d.tone === "warn" ? "#FFB020" : d.tone === "done" ? "#00A65A" : "#2BD38A"} stroke={dark ? "#0A1F3D" : "#FFFFFF"} strokeWidth={2} />
            </g>
          );
          return d.href ? (
            <a key={d.id} href={d.href}>
              {dot}
            </a>
          ) : (
            dot
          );
        })}
      </svg>
      {dots.length <= 6 && dots.length > 0 && (
        <ul className={`flex flex-wrap gap-x-4 gap-y-1 px-5 pb-4 text-xs ${dark ? "text-white/80" : "text-ink-2"}`}>
          {dots.map((d) => (
            <li key={d.id}>
              <b className={dark ? "text-white" : "text-navy"}>{d.label}</b> {d.sub}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
