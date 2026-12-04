import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { SplitWords } from './motion';

/**
 * Ravoq (arka) — sharqona to'yxona peshtoqi. Sayt bo'ylab bezak: sarlavha belgisi,
 * bo'lim foni, rasm yo'q joylar.
 */
export function ArchMark({
  className = '',
  strokeWidth = 1.4,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 44V21.5C9 13.5 17 9.5 24 3c7 6.5 15 10.5 15 18.5V44" />
      <path d="M15 44V23.5c0-5.2 4.6-8.4 9-12.5 4.4 4.1 9 7.3 9 12.5V44" />
      <path d="M5 44h38M24 17.5v3M22.5 19h3" />
    </svg>
  );
}

/** Logo yuklanmagan bo'lsa — nomning bosh harfi ingichka oltin halqa ichida. */
export function Monogram({ name, className = '' }: { name: string; className?: string }) {
  const letter = (name.trim()[0] ?? 'G').toUpperCase();
  return (
    <span
      className={`relative grid place-items-center rounded-full border border-current ${className}`}
      aria-hidden="true"
    >
      <span className="absolute inset-[3px] rounded-full border border-current opacity-40" />
      <span className="font-display leading-none italic">{letter}</span>
    </span>
  );
}

/** Bo'limlar orasidagi nafis bezak: chiziq — gul — chiziq. */
export function Flourish({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 8h38M80 8h38" />
      <path d="M60 2c3 2.6 3 9.4 0 12-3-2.6-3-9.4 0-12z" />
      <path d="M60 8c4-3.4 9-3.4 13 0-4 3.4-9 3.4-13 0zM60 8c-4-3.4-9-3.4-13 0 4 3.4 9 3.4 13 0z" />
      <circle cx="44" cy="8" r="1" fill="currentColor" />
      <circle cx="76" cy="8" r="1" fill="currentColor" />
    </svg>
  );
}

/** Ko'rinishga kirganda yumshoq paydo bo'lish. */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
  ...rest
}: { children: ReactNode; delay?: number; y?: number } & HTMLMotionProps<'div'>) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  light = false,
  align = 'center',
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  light?: boolean;
  align?: 'center' | 'left';
}) {
  const centered = align === 'center';
  return (
    <Reveal className={centered ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <p
        className={`eyebrow flex items-center gap-3 ${centered ? 'justify-center' : ''} text-gold`}
      >
        <ArchMark className="size-4" strokeWidth={2.2} />
        {eyebrow}
      </p>
      <h2
        className={`mt-4 font-display text-[clamp(1.85rem,9vw,2.25rem)] leading-[1.1] font-medium text-balance sm:text-5xl ${
          light ? 'text-ivory' : 'text-ink'
        }`}
      >
        <SplitWords key={title} text={title} onView stagger={0.05} />
      </h2>
      <Flourish
        className={`mt-6 h-4 w-28 ${light ? 'text-gold-light/70' : 'text-gold'} ${centered ? 'mx-auto' : ''}`}
      />
      {subtitle && (
        <p
          className={`mt-6 text-lg leading-relaxed text-pretty ${light ? 'text-ivory/70' : 'text-muted'}`}
        >
          {subtitle}
        </p>
      )}
    </Reveal>
  );
}

export function TelegramIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M21.94 4.3a1.2 1.2 0 0 0-1.62-1.08L2.8 10.12c-1.1.43-1.06 2 .06 2.37l4.46 1.47 1.7 5.27a1.1 1.1 0 0 0 1.82.43l2.5-2.43 4.53 3.33a1.2 1.2 0 0 0 1.88-.71zM9.4 14.3l8.2-6.9-6.6 7.97-.3 3.03z" />
    </svg>
  );
}

export function InstagramIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
