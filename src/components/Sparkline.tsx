/** A small trend line for number cards. Server-rendered SVG, no labels. */
export function Sparkline({ data, className = "", tone = "#00A65A" }: { data: number[]; className?: string; tone?: string }) {
  if (data.length < 2) return null;
  const w = 120;
  const h = 32;
  const max = Math.max(...data);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - ((v - min) / span) * (h - 4)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const up = data.at(-1)! >= data.at(-2)!;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`h-8 w-full ${className}`} preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={tone} opacity={0.12} />
      <path d={d} fill="none" stroke={tone} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={2.5} fill={up ? tone : "#FFB020"} />
    </svg>
  );
}
