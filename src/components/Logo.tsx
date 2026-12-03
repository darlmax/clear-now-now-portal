/** The combined mark from the brand board: Logo A's C wrapping Logo B's Now Now, ending in a green tick. */
export function Mark({ size = 36, color = "#0A1F3D", tick = "#00A65A" }: { size?: number; color?: string; tick?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" overflow="visible" aria-hidden>
      <path d="M75.9 16.9 A42 42 0 1 0 78.1 81.2" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
      <g transform="translate(50 50) skewX(-10) scale(.94) translate(-50 -50)" fill="none" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
        <path d="M28 67 V35 L43 67 V35" stroke={color} />
        <path d="M43 35 L57 67 L89 22" stroke={tick} />
      </g>
    </svg>
  );
}

export function Logo({ dark = false, size = 34, textClass = "flex" }: { dark?: boolean; size?: number; textClass?: string }) {
  const c = dark ? "#FFFFFF" : "#0A1F3D";
  const t = dark ? "#2BD38A" : "#00A65A";
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark size={size} color={c} tick={t} />
      <span className={`${textClass} flex-col leading-none`}>
        <span className="wordmark text-[17px] whitespace-nowrap sm:text-[19px]" style={{ color: c }}>
          CLEAR <span style={{ color: t }}>NOW NOW</span>
        </span>
        <span className="hidden font-display text-[9px] font-medium italic tracking-[0.18em] opacity-75 sm:block" style={{ color: c }}>
          SHIP · CLEAR · DELIVER
        </span>
      </span>
    </span>
  );
}
