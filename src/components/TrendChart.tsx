"use client";
import { useState } from "react";

export type TrendPoint = { label: string; short: string; value: number };

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
const compact = (n: number) => (Math.abs(n) >= 1e6 ? `₦${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}m` : Math.abs(n) >= 1e3 ? `₦${Math.round(n / 1e3)}k` : `₦${Math.round(n)}`);
const nice = (max: number) => {
  if (max <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(max));
  const f = max / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};

/** One-series bar chart over time, with a hover tooltip that shows the change on the bar before. */
export function TrendChart({ points, color = "#00a65a", label }: { points: TrendPoint[]; color?: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 240;
  const L = 52;
  const B = 26;
  const T = 10;
  const top = nice(Math.max(0, ...points.map((p) => p.value)));
  const n = Math.max(points.length, 1);
  const slot = (W - L - 6) / n;
  const bw = Math.max(1, Math.min(36, slot - (slot > 6 ? 2 : 0)));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const every = Math.ceil(n / 12);
  const h = hover !== null ? points[hover] : null;
  const prev = hover ? points[hover - 1] : null;
  const ch = h && prev ? (prev.value ? Math.round(((h.value - prev.value) / prev.value) * 100) : null) : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W} y1={y(top * f)} y2={y(top * f)} stroke="#e3e8ef" strokeWidth={1} />
            <text x={L - 8} y={y(top * f) + 4} textAnchor="end" fontSize={11} fill="#5b6b82">
              {compact(top * f)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = L + 3 + i * slot + (slot - bw) / 2;
          const hh = Math.max(0, y(0) - y(p.value));
          return (
            <g key={i}>
              {p.value > 0 && <rect x={x} y={y(p.value)} width={bw} height={hh} rx={Math.min(4, bw / 2)} fill={color} opacity={hover === null || hover === i ? 1 : 0.45} />}
              <rect x={L + 3 + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
              {i % every === 0 && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#5b6b82">
                  {p.short}
                </text>
              )}
            </g>
          );
        })}
        <line x1={L} x2={W} y1={y(0)} y2={y(0)} stroke="#9aa8bb" strokeWidth={1} />
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-1 rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg"
          style={{ left: `${Math.min(70, Math.max(2, ((L + (hover! + 0.5) * slot) / W) * 100 - 10))}%` }}
        >
          <p className="font-bold">{h.label}</p>
          <p className="text-base font-extrabold tabular-nums">{naira(h.value)}</p>
          {prev && <p className="text-ink-2">{ch === null ? (h.value ? "Nothing the period before" : "") : `${ch > 0 ? "+" : ""}${ch}% on ${prev.label}`}</p>}
        </div>
      )}
    </div>
  );
}
