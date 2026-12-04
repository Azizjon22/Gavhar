import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SiteHall } from '../api';
import { useI18n } from '../i18n';
import { ArchMark, Reveal, SectionHeading } from './ui';

const ease = [0.22, 1, 0.36, 1] as const;

export function Halls({
  halls,
  calendarEnabled,
  onChoose,
}: {
  halls: SiteHall[];
  calendarEnabled: boolean;
  onChoose: (hall: SiteHall) => void;
}) {
  const { t } = useI18n();
  if (halls.length === 0) return null;
  return (
    <section id="halls" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.halls.eyebrow} title={t.halls.title} />
        <div className="mt-16 grid gap-20 sm:gap-28">
          {halls.map((hall, i) => (
            <HallRow
              key={hall.id}
              hall={hall}
              reverse={i % 2 === 1}
              calendarEnabled={calendarEnabled}
              onChoose={() => onChoose(hall)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function HallRow({
  hall,
  reverse,
  calendarEnabled,
  onChoose,
}: {
  hall: SiteHall;
  reverse: boolean;
  calendarEnabled: boolean;
  onChoose: () => void;
}) {
  const { t, fmt } = useI18n();
  // Tik rasm (telefonda olingan) — ramka ham tik bo'ladi, rasm kesilib ketmasin.
  const cover = hall.images[0];
  const portrait = Boolean(cover?.width && cover.height && cover.height > cover.width);
  const paragraphs = (hall.description ?? '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article
      className={`grid items-center gap-10 lg:gap-16 ${
        portrait ? 'lg:grid-cols-[0.85fr_1fr]' : 'lg:grid-cols-[1.25fr_1fr]'
      }`}
    >
      <Reveal
        className={`${reverse ? 'lg:order-2' : ''} ${portrait ? 'mx-auto w-full max-w-md lg:max-w-lg' : ''}`}
      >
        <HallPhotos hall={hall} portrait={portrait} />
      </Reveal>
      <Reveal delay={0.12} className={reverse ? 'lg:order-1' : ''}>
        <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-bold text-gold-dark">
          <Users className="size-4" />
          {fmt(t.halls.capacity, hall.capacity.toLocaleString('ru-RU'))}
        </p>
        <h3 className="mt-5 font-display text-4xl leading-tight font-medium text-balance text-ink sm:text-5xl">
          {hall.name}
        </h3>
        <div className="mt-5 space-y-4">
          {paragraphs.map((paragraph, i) => (
            <p key={i} className="text-lg leading-relaxed text-pretty text-muted">
              {paragraph}
            </p>
          ))}
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={onChoose} className="btn btn-emerald">
            {t.halls.request}
          </button>
          {calendarEnabled && (
            <a href="#calendar" className="btn btn-outline">
              <CalendarDays className="size-4" />
              {t.cta.calendar}
            </a>
          )}
        </div>
      </Reveal>
    </article>
  );
}

function HallPhotos({ hall, portrait }: { hall: SiteHall; portrait: boolean }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const images = hall.images;
  const count = images.length;
  const go = (step: number) => setIndex((i) => (i + step + count) % count);

  if (count === 0) {
    return (
      <div className="ornament-bg relative grid aspect-[4/3] place-items-center overflow-hidden rounded-t-[12rem] rounded-b-[2rem] text-gold-light/80 shadow-2xl shadow-emerald/25 sm:rounded-t-[16rem]">
        <ArchMark className="size-24" strokeWidth={0.8} />
      </div>
    );
  }

  const current = images[index] ?? images[0]!;
  return (
    <div className="relative">
      {/* Ravoq shaklidagi ramka — sharqona peshtoq. */}
      <div className="pointer-events-none absolute -inset-3 -z-10 rounded-t-[13rem] rounded-b-[2.4rem] border border-gold/40 sm:-inset-4 sm:rounded-t-[17rem]" />
      <div
        className={`relative overflow-hidden rounded-t-[12rem] rounded-b-[2rem] bg-emerald-deep shadow-2xl shadow-emerald/25 sm:rounded-t-[16rem] ${
          portrait ? 'aspect-[4/5]' : 'aspect-[4/3]'
        }`}
        onTouchStart={(event) => {
          touchX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          const end = event.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start === null || end === undefined || count < 2) return;
          if (Math.abs(end - start) > 40) go(end < start ? 1 : -1);
        }}
      >
        <AnimatePresence initial={false}>
          <motion.img
            key={current.url}
            src={current.url}
            alt={hall.name}
            loading="lazy"
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease }}
            className="absolute inset-0 size-full object-cover object-[center_40%]"
          />
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-emerald-night/60 to-transparent" />

        {count > 1 && (
          <>
            <div className="absolute right-4 bottom-4 flex gap-2 sm:right-6 sm:bottom-6">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t.halls.prev}
                className="grid size-11 cursor-pointer place-items-center rounded-full bg-ivory/90 text-ink shadow-lg backdrop-blur transition hover:bg-ivory"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t.halls.next}
                className="grid size-11 cursor-pointer place-items-center rounded-full bg-ivory/90 text-ink shadow-lg backdrop-blur transition hover:bg-ivory"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
            <div className="absolute bottom-6 left-6 flex gap-1.5 sm:bottom-8 sm:left-8">
              {images.map((image, i) => (
                <span
                  key={image.url}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i === index ? 'w-6 bg-gold-light' : 'w-1.5 bg-ivory/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
