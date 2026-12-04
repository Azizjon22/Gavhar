import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Sichqonchali qurilmami (telefon emas). */
function useFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    setFine(query.matches);
    const onChange = () => setFine(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return fine;
}

/**
 * Sarlavha so'zlari pastdan "niqob" ichidan birin-ketin chiqadi.
 * Ekran o'quvchi butun matnni bir marta o'qiydi.
 */
export function SplitWords({
  text,
  delay = 0,
  stagger = 0.07,
  onView = false,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  /** true — ko'rinishga kirganda; false — darhol (bosh ekran). */
  onView?: boolean;
}) {
  const reduce = useReducedMotion();
  const words = text.split(/\s+/).filter(Boolean);
  if (reduce) return <>{text}</>;
  // Kuzatuv butun qatorda: so'zning o'zi niqob ostida yashiringan, uni "ko'rinmaydi" deb
  // hisoblab animatsiya hech qachon boshlanmasdi.
  return (
    <>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        initial="hidden"
        {...(onView
          ? { whileInView: 'shown', viewport: { once: true, margin: '-40px' } }
          : { animate: 'shown' })}
      >
        {words.map((word, i) => (
          <span key={`${word}-${i}`}>
            <span className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
              <motion.span
                className="inline-block origin-bottom-left"
                variants={{
                  hidden: { y: '115%', rotate: 4 },
                  shown: {
                    y: '0%',
                    rotate: 0,
                    transition: { duration: 1.05, delay: delay + i * stagger, ease: EASE },
                  },
                }}
              >
                {word}
              </motion.span>
            </span>
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </motion.span>
    </>
  );
}

/** Tugma sichqonchaga "tortiladi" — faqat kompyuterda. */
export function Magnetic({
  children,
  strength = 0.32,
}: {
  children: ReactNode;
  strength?: number;
}) {
  const fine = useFinePointer();
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    x.set((event.clientX - rect.left - rect.width / 2) * strength);
    y.set((event.clientY - rect.top - rect.height / 2) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  if (!fine) return <>{children}</>;
  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className="inline-flex"
    >
      {children}
    </motion.div>
  );
}

/** Karta sichqoncha tomon 3D egiladi va ustidan yaltiroq nur o'tadi. */
export function Tilt({
  children,
  className = '',
  max = 8,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
}) {
  const fine = useFinePointer();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 180, damping: 18, mass: 0.5 };
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), spring);
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), spring);
  const glareX = useTransform(px, (v) => `${v * 100}%`);
  const glareY = useTransform(py, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX} ${glareY}, rgb(255 255 255 / 0.22), transparent 55%)`;
  const glareOpacity = useSpring(0, spring);

  if (!fine || reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      ref={ref}
      className={`relative [transform-style:preserve-3d] ${className}`}
      style={{ rotateX, rotateY, transformPerspective: 1100 }}
      onPointerMove={(event) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        px.set((event.clientX - rect.left) / rect.width);
        py.set((event.clientY - rect.top) / rect.height);
        glareOpacity.set(1);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
        glareOpacity.set(0);
      }}
    >
      {children}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[2rem] mix-blend-overlay"
        style={{ background: glare, opacity: glareOpacity }}
      />
    </motion.div>
  );
}

/** Sahifa tepasidagi ingichka oltin chiziq — qancha o'qilganini ko'rsatadi. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-gradient-to-r from-gold-dark via-gold-light to-gold"
      style={{ scaleX }}
    />
  );
}

/** Element skroll paytida o'z tezligida suzadi (parallaks). */
export function Parallax({
  children,
  offset = 60,
  className = '',
}: {
  children: ReactNode;
  offset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  return (
    <motion.div ref={ref} style={reduce ? undefined : { y }} className={className}>
      {children}
    </motion.div>
  );
}
