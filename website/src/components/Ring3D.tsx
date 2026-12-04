import {
  motion,
  type MotionValue,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { SiteMedia } from '../api';

const MAX_CARDS = 12;
const AUTO_SPEED = -7; // daraja/soniya

function cardWidth(): number {
  if (window.innerWidth < 640) return 150;
  if (window.innerWidth < 1024) return 200;
  return 240;
}

/**
 * Galereyaning eng yaxshi suratlari 3D halqada: o'zi sekin aylanadi, skroll bilan buriladi,
 * barmoq/sichqoncha bilan aylantirsa bo'ladi. Bosilsa — katta ko'rinishda ochiladi.
 * Faqat CSS 3D — WebGL kerak emas, telefonda ham yengil.
 */
export function Ring3D({ items, onOpen }: { items: SiteMedia[]; onOpen: (id: string) => void }) {
  const cards = items.filter((item) => item.kind === 'IMAGE').slice(0, MAX_CARDS);
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { margin: '120px' });
  const [width, setWidth] = useState(220);

  useEffect(() => {
    const update = () => setWidth(cardWidth());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const base = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start end', 'end start'] });
  const fromScroll = useTransform(scrollYProgress, [0, 1], [-70, 70]);
  const rotation = useTransform(() => base.get() + fromScroll.get());

  const dragging = useRef(false);
  const moved = useRef(0);
  const velocity = useRef(0);

  useAnimationFrame((_, delta) => {
    if (!inView || reduce || dragging.current) return;
    velocity.current *= 0.94;
    base.set(base.get() + (AUTO_SPEED * delta) / 1000 + velocity.current);
  });

  if (cards.length < 6) return null;

  const step = 360 / cards.length;
  const height = Math.round(width * 1.3);
  const radius = Math.round(width / 2 / Math.tan(Math.PI / cards.length) + width * 0.2);

  return (
    <motion.div
      ref={stage}
      className="relative mt-4 cursor-grab overflow-hidden select-none active:cursor-grabbing"
      style={{ height: Math.round(height * 1.35) + 40, perspective: 1700, touchAction: 'pan-y' }}
      onPanStart={() => {
        dragging.current = true;
        moved.current = 0;
      }}
      onPan={(_, info) => {
        moved.current += Math.abs(info.delta.x);
        base.set(base.get() + info.delta.x * 0.22);
      }}
      onPanEnd={(_, info) => {
        dragging.current = false;
        velocity.current = (info.velocity.x * 0.22) / 60;
      }}
    >
      <motion.div
        className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]"
        style={{ rotateX: -7, rotateY: rotation }}
      >
        {cards.map((item, i) => (
          <RingCard
            key={item.id}
            item={item}
            angle={i * step}
            radius={radius}
            width={width}
            height={height}
            rotation={rotation}
            label={`${i + 1} / ${cards.length}`}
            onOpen={() => {
              if (moved.current < 8) onOpen(item.id);
            }}
          />
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-emerald-night to-transparent sm:w-32" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-emerald-night to-transparent sm:w-32" />
    </motion.div>
  );
}

function RingCard({
  item,
  angle,
  radius,
  width,
  height,
  rotation,
  label,
  onOpen,
}: {
  label: string;
  item: SiteMedia;
  angle: number;
  radius: number;
  width: number;
  height: number;
  rotation: MotionValue<number>;
  onOpen: () => void;
}) {
  // Old tomondagilari yorqin, orqadagilari xira — chuqurlik hissi.
  const facing = useTransform(rotation, (r) => Math.cos(((angle + r) * Math.PI) / 180));
  const opacity = useTransform(facing, (f) => 0.12 + 0.88 * Math.max(0, (f + 0.35) / 1.35));

  return (
    <div
      className="absolute"
      style={{
        width,
        height,
        left: -width / 2,
        top: -height / 2,
        transform: `rotateY(${angle}deg) translateZ(${radius}px)`,
      }}
    >
      <motion.button
        type="button"
        onClick={onOpen}
        style={{ opacity }}
        className="group block size-full cursor-zoom-in overflow-hidden rounded-2xl bg-ivory/5 shadow-[0_30px_60px_-25px_rgb(0_0_0/0.8)] ring-1 ring-gold/25"
        aria-label={label}
      >
        <img
          src={item.thumbUrl ?? item.url}
          alt=""
          loading="lazy"
          draggable={false}
          className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </motion.button>
    </div>
  );
}
