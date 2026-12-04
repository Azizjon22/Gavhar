/**
 * Qishki bosh ekran: Qor bobo kiyiklar qo'shilgan chanada osmon bo'ylab uchib o'tadi.
 * Oltin siluet (brend rangi), ortidan sehrli uchqunlar. Sof SVG + CSS animatsiya —
 * qo'shimcha kutubxona yo'q; harakatni kamaytirish yoqilgan bo'lsa ko'rinmaydi.
 */

/** Kiyik (o'ngga qarab chopmoqda). Oyoqlar alohida — chopish animatsiyasi uchun. */
function Reindeer({ x, y, delay }: { x: number; y: number; delay: number }) {
  const legDelay = { animationDelay: `${delay}s` };
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="sleigh-bob" style={{ animationDelay: `${delay * 2}s` }}>
        <ellipse cx="24" cy="18" rx="13" ry="6.5" />
        <path d="M32 15C36 11 39 7 41 4l4 2c-2 4-5 9-9 14z" />
        <path d="M40 2c3-2 7-1 10 1l4 2c1 1 0 2.5-1.5 2.5L47 7c-3 0-6-1-7-5z" />
        <path d="M41 2l-3-2 3.5.5z" />
        <path d="M11 15l-4-2 3 4z" />
        <g fill="none" strokeWidth="1.3" strokeLinecap="round">
          <path d="M42 1c-1-4-3-6-6-7M40-2l-3 1M39.5-4l1.5-3M44 1c1-4 3-6 6-7M46-2l3 1M47.5-4l-1-3" />
          <g strokeWidth="2.3">
            <path className="leg-front" style={legDelay} d="M33 21l6 6h5" />
            <path className="leg-front leg-alt" style={legDelay} d="M30 22l5 8 4 1" />
            <path className="leg-back" style={legDelay} d="M15 21l-7 5-5-1" />
            <path className="leg-back leg-alt" style={legDelay} d="M18 22l-6 8-4 1" />
          </g>
        </g>
      </g>
    </g>
  );
}

export function SantaSleigh() {
  return (
    <div
      aria-hidden="true"
      className="sleigh-flight pointer-events-none absolute top-[11%] left-0 w-[clamp(170px,30vw,380px)] motion-reduce:hidden lg:top-[13%]"
    >
      <svg
        viewBox="-72 -16 322 56"
        className="w-full overflow-visible text-gold-light drop-shadow-[0_0_10px_rgb(234_211_154/0.55)]"
        fill="currentColor"
        stroke="currentColor"
      >
        {/* Sehrli uchqunlar izi */}
        <g stroke="none">
          {[
            [-6, 29, 1.6],
            [-15, 32, 1.3],
            [-24, 30, 1.5],
            [-33, 34, 1.1],
            [-43, 32, 1.2],
            [-54, 35, 0.9],
            [-66, 33, 0.8],
          ].map(([cx, cy, r], i) => (
            <circle
              key={i}
              className="sleigh-dust"
              style={{ animationDelay: `${i * 0.18}s` }}
              cx={cx}
              cy={cy}
              r={r}
            />
          ))}
        </g>

        {/* Jilovlar: Qor boboning qo'lidan kiyiklargacha */}
        <path
          fill="none"
          strokeWidth="0.8"
          opacity="0.8"
          d="M40 12C55 16 66 17 78 17M46 22C62 22 70 18 80 16C100 12 112 13 130 12C150 9 166 9 182 8"
        />

        {/* Chana va Qor bobo */}
        <g className="sleigh-bob">
          <circle cx="10" cy="12" r="7" />
          <path d="M8 4l2 2 2-2z" />
          <path d="M18 24c-1-8 1-15 7-16 5 0 8 6 8 16z" />
          <circle cx="26" cy="5" r="3.6" />
          <path d="M22.5 3.5c.5-4.5 4.5-6.5 8.5-4.5l3 3-4 .5-.5 1z" />
          <circle cx="34.5" cy="2.5" r="1.3" />
          <path fill="none" strokeWidth="2" strokeLinecap="round" d="M31 14l9-2" />
          <path d="M4 18h36c4 0 5 4 4 8-1 3-4 4-8 4H12c-6 0-9-5-8-12z" />
          <g fill="none" strokeWidth="1.6" strokeLinecap="round">
            <path d="M40 18c6-2 8-8 5-10" />
            <path d="M2 34h40c6 0 8-4 6-7M12 30v4M34 30v4" />
          </g>
          <path fill="none" stroke="#0a3328" strokeOpacity="0.35" strokeWidth="1" d="M10 23.5h30" />
        </g>

        <Reindeer x={64} y={-2} delay={0} />
        <Reindeer x={116} y={-6} delay={0.15} />
        <Reindeer x={168} y={-10} delay={0.3} />
      </svg>
    </div>
  );
}
