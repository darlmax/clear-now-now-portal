/**
 * The homepage hero banner illustration: dusk over the Lagos port, cranes loading containers,
 * cars on the quay and a car carrier sailing in. Drawn in the brand colours, so it is sharp
 * at any size and adds almost nothing to page weight. Motion is gentle and switches off for
 * visitors who ask their device for reduced motion (see globals.css).
 */
const BOX = ["#00a65a", "#1d5fa8", "#ffb020", "#e9eef4", "#c62828", "#2bd38a", "#14305a"];

function Crane({ x, h, delay }: { x: number; h: number; delay: string }) {
  const top = 330 - h;
  return (
    <g>
      <path d={`M${x} 330 V${top} M${x + 34} 330 V${top}`} stroke="#ffb020" strokeWidth="6" />
      <path d={`M${x - 70} ${top} H${x + 120}`} stroke="#ffb020" strokeWidth="7" strokeLinecap="round" />
      <path d={`M${x} ${top + 30} L${x + 34} ${top} M${x + 34} ${top + 30} L${x} ${top}`} stroke="#ffb020" strokeWidth="3" />
      <path d={`M${x + 17} ${top} L${x + 17} ${top - 26} L${x + 120} ${top}`} stroke="#ffb020" strokeWidth="3" fill="none" />
      {/* trolley with a container going up and down */}
      <g className="cnn-hoist" style={{ animationDelay: delay }}>
        <path d={`M${x - 40} ${top} V${top + 46}`} stroke="#c9d3df" strokeWidth="1.5" />
        <rect x={x - 58} y={top + 46} width="36" height="16" rx="2" fill={BOX[(x / 10) % BOX.length | 0]} />
      </g>
    </g>
  );
}

function Stack({ x, rows, cols, seed }: { x: number; rows: number; cols: number; seed: number }) {
  const out = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out.push(<rect key={`${r}-${c}`} x={x + c * 38} y={316 - r * 15} width="36" height="14" rx="1.5" fill={BOX[(r * 3 + c + seed) % BOX.length]} />);
  return <g>{out}</g>;
}

function Car({ x, color }: { x: number; color: string }) {
  return (
    <g transform={`translate(${x} 312)`}>
      <path d="M2 12 C4 5 10 3 16 3 H26 C32 3 36 7 40 12 Z" fill={color} />
      <rect x="0" y="10" width="44" height="7" rx="3" fill={color} />
      <circle cx="10" cy="18" r="3.2" fill="#0a1f3d" />
      <circle cx="34" cy="18" r="3.2" fill="#0a1f3d" />
      <path d="M14 5 H25 L29 10 H12 Z" fill="#cfe3f5" opacity=".8" />
    </g>
  );
}

function Ship() {
  return (
    <g>
      {/* hull */}
      <path d="M0 52 H300 L286 78 H18 Z" fill="#0a1f3d" />
      <path d="M2 56 H298" stroke="#00a65a" strokeWidth="4" />
      {/* car carrier superstructure: tall box with rows of ports */}
      <rect x="16" y="0" width="262" height="54" rx="6" fill="#f4f7fb" />
      {[12, 24, 36].map((y) => (
        <g key={y}>
          {Array.from({ length: 21 }).map((_, i) => (
            <rect key={i} x={28 + i * 12} y={y} width="6" height="3" rx="1" fill="#9fb3c8" />
          ))}
        </g>
      ))}
      <rect x="236" y="-14" width="36" height="16" rx="3" fill="#f4f7fb" />
      <rect x="242" y="-10" width="24" height="4" rx="1" fill="#1d5fa8" />
      <rect x="250" y="-26" width="8" height="13" fill="#0a1f3d" />
      <text x="40" y="9" fontSize="7" fontWeight="800" fontStyle="italic" fill="#0a1f3d" fontFamily="system-ui, sans-serif" letterSpacing=".5">
        CLEAR <tspan fill="#00a65a">NOW NOW</tspan>
      </text>
      {/* wake */}
      <path d="M-40 78 C-20 74 0 80 20 76" stroke="#cfe3f5" strokeWidth="2" fill="none" opacity=".5" className="cnn-wake" />
    </g>
  );
}

export function HeroScene() {
  return (
    <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id="cnn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1f3d" />
          <stop offset=".55" stopColor="#14305a" />
          <stop offset=".8" stopColor="#1d5fa8" />
          <stop offset="1" stopColor="#f0a24a" />
        </linearGradient>
        <linearGradient id="cnn-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#11507f" />
          <stop offset="1" stopColor="#0a2847" />
        </linearGradient>
        <radialGradient id="cnn-sun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffd27a" stopOpacity=".95" />
          <stop offset=".35" stopColor="#ffb020" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffb020" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1440" height="420" fill="url(#cnn-sky)" />
      <circle cx="1010" cy="300" r="150" fill="url(#cnn-sun)" />
      <circle cx="1010" cy="300" r="34" fill="#ffd27a" opacity=".9" />

      {/* stars */}
      {[
        [120, 40],
        [260, 80],
        [420, 30],
        [610, 70],
        [780, 24],
        [930, 60],
        [1180, 36],
        [1330, 76],
      ].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="1.4" fill="#fff" className="cnn-twinkle" style={{ animationDelay: `${(x % 7) * 0.4}s` }} />
      ))}

      {/* Lagos skyline in the distance */}
      <g fill="#0c2647" opacity=".85">
        {[
          [700, 60],
          [730, 90],
          [770, 50],
          [800, 120],
          [835, 70],
          [870, 95],
          [905, 55],
          [1180, 80],
          [1215, 110],
          [1250, 65],
          [1290, 140],
          [1330, 85],
          [1370, 60],
        ].map(([x, h]) => (
          <rect key={x} x={x} y={330 - h} width="28" height={h} />
        ))}
      </g>

      {/* birds */}
      <g stroke="#cfe3f5" strokeWidth="1.6" fill="none" strokeLinecap="round" className="cnn-birds">
        <path d="M300 120 q6 -6 12 0 q6 -6 12 0" />
        <path d="M335 105 q5 -5 10 0 q5 -5 10 0" />
        <path d="M360 130 q4 -4 8 0 q4 -4 8 0" />
      </g>

      {/* port: quay, cranes, container stacks, cars waiting */}
      <rect x="880" y="330" width="560" height="14" fill="#0a1f3d" />
      <Stack x={960} rows={4} cols={3} seed={1} />
      <Stack x={1110} rows={3} cols={4} seed={4} />
      <Stack x={1290} rows={5} cols={3} seed={2} />
      <Crane x={1010} h={190} delay="0s" />
      <Crane x={1200} h={220} delay="-2.5s" />
      <Car x={900} color="#e9eef4" />
      <Car x={1060} color="#c62828" />
      <Car x={1245} color="#1d5fa8" />

      {/* sea */}
      <rect y="330" width="1440" height="90" fill="url(#cnn-sea)" />
      <g className="cnn-waves" stroke="#5f9fd6" strokeWidth="1.5" fill="none" opacity=".45">
        {[350, 372, 396].map((y, i) => (
          <path key={y} d={`M-200 ${y} ${Array.from({ length: 22 }, (_, k) => `q 40 ${i % 2 ? -5 : 5} 80 0`).join(" ")}`} />
        ))}
      </g>
      <path d="M0 330 H880" stroke="#ffd27a" strokeOpacity=".25" strokeWidth="2" />

      {/* the car carrier sailing in */}
      <g className="cnn-sail">
        <g className="cnn-bob">
          <g transform="translate(0 270)">
            <Ship />
          </g>
        </g>
      </g>
    </svg>
  );
}
