import { motion } from 'framer-motion';
import { useId } from 'react';

/**
 * Qishki bosh ekran: chiroqlari yonib-o'chib turadigan bezatilgan Yangi yil archasi.
 * Sof SVG; chiroqlar CSS animatsiyasi bilan miltillaydi. Faqat kompyuter va planshetda
 * (telefonda joy yo'q — Hero.tsx'da yashiriladi).
 */

const CX = 150;
/** Archa qavatlari (tepadan pastga): cho'qqi, pastki chet va yarim kenglik. */
const TIERS = [
  { top: 40, bottom: 132, hw: 54 },
  { top: 86, bottom: 204, hw: 84 },
  { top: 142, bottom: 284, hw: 114 },
  { top: 206, bottom: 372, hw: 144 },
];

/** Har safar bir xil "tasodifiy" son (0..1) — server va brauzerda chizma o'zgarmasin. */
const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const LIGHT_COLORS = ['#ffe08a', '#fff4d6', '#ff7b6b', '#ffd166', '#a8dcff', '#fff4d6'];

/** Pastki chekka to'lqinsimon (shox uchlari). */
function tierPath({ top, bottom, hw }: (typeof TIERS)[number]): {
  body: string;
  edge: string;
} {
  const scallops = Math.round(hw / 16);
  const step = (hw * 2) / scallops;
  let waves = '';
  for (let i = 0; i < scallops; i += 1) {
    const x0 = CX + hw - step * i;
    waves += ` Q${x0 - step / 2} ${bottom + 11} ${x0 - step} ${bottom}`;
  }
  return {
    body: `M${CX} ${top} L${CX + hw} ${bottom}${waves} Z`,
    edge: `M${CX + hw} ${bottom}${waves}`,
  };
}

type Point = [number, number];
const onEdge = (tier: (typeof TIERS)[number], side: -1 | 1, f: number): Point => [
  CX + side * tier.hw * f,
  tier.top + (tier.bottom - tier.top) * f,
];

/** Gulchambar: qavatning bir chetidan ikkinchisiga osilgan egri chiziq. */
const GARLANDS = TIERS.map((tier, i) => {
  const flip = i % 2 === 0 ? 1 : -1;
  const a = onEdge(tier, -1 as const, flip > 0 ? 0.6 : 0.85);
  const b = onEdge(tier, 1 as const, flip > 0 ? 0.85 : 0.6);
  const c: Point = [CX, (a[1] + b[1]) / 2 + 24 + i * 3];
  return { a, b, c };
});

const bezier = ({ a, b, c }: (typeof GARLANDS)[number], t: number): Point => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1],
];

const LIGHTS = GARLANDS.flatMap((garland, g) => {
  const count = 6 + g * 2;
  return Array.from({ length: count }, (_, i) => {
    const seed = g * 31 + i * 7;
    const [x, y] = bezier(garland, (i + 0.5) / count);
    return {
      x,
      y,
      color: LIGHT_COLORS[Math.floor(rand(seed) * LIGHT_COLORS.length)]!,
      duration: 1.3 + rand(seed + 1) * 1.6,
      delay: -rand(seed + 2) * 3,
    };
  });
});

const BAUBLES: { tier: number; s: number; color: string; r: number }[] = [
  { tier: 0, s: -0.55, color: '#c8463d', r: 5.5 },
  { tier: 1, s: -0.72, color: '#d9ad4c', r: 6.5 },
  { tier: 1, s: 0.4, color: '#f3e7cf', r: 6 },
  { tier: 2, s: -0.4, color: '#c8463d', r: 7 },
  { tier: 2, s: 0.78, color: '#d9ad4c', r: 7 },
  { tier: 3, s: -0.82, color: '#f3e7cf', r: 7.5 },
  { tier: 3, s: -0.08, color: '#d9ad4c', r: 8 },
  { tier: 3, s: 0.6, color: '#c8463d', r: 7.5 },
];

function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + Math.cos(angle) * radius).toFixed(1)} ${(cy + Math.sin(angle) * radius).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

export function NewYearTree({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const needles = `needles-${id}`;
  const glow = `glow-${id}`;
  const shine = `shine-${id}`;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1.6, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-none ${className}`}
    >
      <svg viewBox="0 0 300 420" preserveAspectRatio="xMaxYMax meet" className="size-full">
        <defs>
          <linearGradient id={needles} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#1f8a5c" />
            <stop offset="0.55" stopColor="#11603f" />
            <stop offset="1" stopColor="#08391f" />
          </linearGradient>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="#f5d98f" stopOpacity="0.38" />
            <stop offset="1" stopColor="#f5d98f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={shine} cx="0.35" cy="0.3" r="0.7">
            <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Archa ortidagi iliq nur */}
        <ellipse className="tree-glow" cx={CX} cy="230" rx="170" ry="210" fill={`url(#${glow})`} />

        {/* Tana */}
        <rect x={CX - 12} y="360" width="24" height="34" rx="3" fill="#5b3a22" />

        {/* Qavatlar: pastdan tepaga — yuqoridagisi pastdagisining ustida */}
        {[...TIERS].reverse().map((tier) => {
          const { body, edge } = tierPath(tier);
          return (
            <g key={tier.top}>
              <path d={body} fill={`url(#${needles})`} />
              <path d={body} fill="none" stroke="#ead39a" strokeOpacity="0.22" strokeWidth="1" />
              {/* Shoxlardagi qor */}
              <path
                d={edge}
                fill="none"
                stroke="#f4f8ff"
                strokeOpacity="0.9"
                strokeWidth="3.2"
                strokeLinecap="round"
                transform="translate(0 -2.5)"
              />
            </g>
          );
        })}

        {/* Oltin gulchambarlar */}
        {GARLANDS.map(({ a, b, c }, i) => (
          <path
            key={i}
            d={`M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`}
            fill="none"
            stroke="#ead39a"
            strokeOpacity="0.75"
            strokeWidth="1.4"
          />
        ))}

        {/* Sharlar */}
        {BAUBLES.map(({ tier, s, color, r }, i) => {
          const t = TIERS[tier]!;
          const x = CX + t.hw * s * 0.92;
          const y = t.bottom + 2 + r;
          return (
            <g key={i}>
              <path d={`M${x} ${t.bottom - 3}V${y - r}`} stroke="#ead39a" strokeWidth="0.8" />
              <rect x={x - 2} y={y - r - 2.5} width="4" height="3" rx="0.8" fill="#ead39a" />
              <circle cx={x} cy={y} r={r} fill={color} />
              <circle cx={x} cy={y} r={r} fill={`url(#${shine})`} />
            </g>
          );
        })}

        {/* Yonib-o'chadigan chiroqlar */}
        {LIGHTS.map((light, i) => (
          <g
            key={i}
            className="tree-light"
            style={{
              animationDuration: `${light.duration.toFixed(2)}s`,
              animationDelay: `${light.delay.toFixed(2)}s`,
            }}
          >
            <circle cx={light.x} cy={light.y} r="6" fill={light.color} opacity="0.3" />
            <circle cx={light.x} cy={light.y} r="2.5" fill={light.color} />
          </g>
        ))}

        {/* Tepadagi yulduz */}
        <circle className="tree-glow" cx={CX} cy="30" r="30" fill={`url(#${glow})`} />
        <path
          className="tree-star"
          d={starPath(CX, 30, 17, 7.2)}
          fill="#f5d98f"
          stroke="#fff4d6"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Sovg'a qutilari */}
        <g>
          <rect x="70" y="372" width="50" height="40" rx="3" fill="#b83d35" />
          <path d="M95 372v40M70 390h50" stroke="#ead39a" strokeWidth="4" />
          <path
            d="M95 372c-8-10-18-8-14-1 3 4 14 1 14 1 0 0 11 3 14-1 4-7-6-9-14 1z"
            fill="none"
            stroke="#ead39a"
            strokeWidth="2.4"
          />
          <rect x="184" y="384" width="44" height="28" rx="3" fill="#f3e7cf" />
          <path d="M206 384v28M184 396h44" stroke="#b83d35" strokeWidth="3.5" />
          <rect x="122" y="394" width="30" height="18" rx="2.5" fill="#d9ad4c" />
          <path d="M137 394v18" stroke="#0f4c3a" strokeWidth="3" />
        </g>
      </svg>
    </motion.div>
  );
}
