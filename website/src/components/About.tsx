import { animate, motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { pick, type SiteData } from '../api';
import { useI18n } from '../i18n';
import { SERVICE_ICONS } from './icons';
import { Parallax } from './motion';
import { ArchMark, Reveal, SectionHeading } from './ui';

/** "1200+" → raqam qismi sanab chiqadi, qo'shimchasi ("+", " yil") o'z joyida qoladi. */
function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const match = /^(\D*)(\d[\d\s]*)(.*)$/.exec(value);
  const target = match ? Number(match[2]?.replace(/\s/g, '')) : NaN;
  const [shown, setShown] = useState(Number.isFinite(target) ? 0 : NaN);

  useEffect(() => {
    if (!inView || !Number.isFinite(target)) return;
    const controls = animate(0, target, {
      duration: 2,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, target]);

  if (!match || !Number.isFinite(target)) return <span ref={ref}>{value}</span>;
  return (
    <span ref={ref}>
      {match[1]}
      {shown.toLocaleString('ru-RU')}
      {match[3]}
    </span>
  );
}

const STAT_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
};

export function Stats({ stats }: { stats: SiteData['content']['stats'] }) {
  const { lang } = useI18n();
  if (stats.length === 0) return null;
  return (
    <section className="relative -mt-px bg-emerald-night">
      <div
        className={`mx-auto grid max-w-7xl gap-px bg-ivory/10 ${STAT_COLS[Math.min(stats.length, 4)]}`}
      >
        {stats.map((stat, i) => (
          <Reveal
            key={i}
            delay={i * 0.08}
            className="bg-emerald-night px-5 py-10 text-center sm:px-8 sm:py-14"
          >
            <p className="gold-text font-display text-4xl font-semibold sm:text-5xl">
              <CountUp value={stat.value} />
            </p>
            <p className="mt-3 text-xs font-bold tracking-[0.2em] text-ivory/60 uppercase sm:text-sm">
              {pick(stat.label, lang)}
            </p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function About({ data }: { data: SiteData }) {
  const { t, lang } = useI18n();
  const { about } = data.content;
  const images = data.aboutImages.slice(0, 3);
  const paragraphs = pick(about.text, lang)
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section id="about" className="relative overflow-hidden py-24 sm:py-32">
      <ArchMark
        className="pointer-events-none absolute -top-10 -right-24 size-[30rem] text-gold/[0.08]"
        strokeWidth={0.4}
      />
      <div
        className={`mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 ${
          images.length > 0 ? 'lg:grid-cols-[1.05fr_1fr] lg:gap-20' : ''
        }`}
      >
        {images.length > 0 && <Collage images={images} />}

        <div className={images.length > 0 ? '' : 'mx-auto max-w-3xl text-center'}>
          <SectionHeading
            eyebrow={t.about.eyebrow}
            title={pick(about.title, lang)}
            align={images.length > 0 ? 'left' : 'center'}
          />
          <div className="mt-8 space-y-5">
            {paragraphs.map((paragraph, i) => (
              <Reveal key={i} delay={0.1 + i * 0.08}>
                <p className="text-lg leading-relaxed text-pretty text-muted">{paragraph}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Collage({ images }: { images: SiteData['aboutImages'] }) {
  const [first, second, third] = images;
  return (
    <div className="relative">
      <div className="absolute -inset-4 -z-10 translate-x-6 translate-y-6 rounded-[2.5rem] border border-gold/40 sm:-inset-6" />
      {images.length === 1 && first && (
        <Reveal className="overflow-hidden rounded-[2rem] shadow-2xl shadow-emerald/20">
          <img src={first.url} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
        </Reveal>
      )}
      {images.length >= 2 && first && second && (
        <div className="grid grid-cols-5 gap-4">
          <Parallax offset={18} className="col-span-3">
            <Reveal className="h-full overflow-hidden rounded-[2rem] shadow-2xl shadow-emerald/20">
              <motion.img
                whileHover={{ scale: 1.05 }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                src={first.url}
                alt=""
                loading="lazy"
                className="aspect-[3/4] h-full w-full object-cover"
              />
            </Reveal>
          </Parallax>
          <Parallax offset={55} className="col-span-2 flex flex-col gap-4 pt-12">
            <Reveal
              delay={0.15}
              className="overflow-hidden rounded-[1.5rem] shadow-xl shadow-emerald/15"
            >
              <motion.img
                whileHover={{ scale: 1.05 }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                src={second.url}
                alt=""
                loading="lazy"
                className="aspect-square w-full object-cover"
              />
            </Reveal>
            {third ? (
              <Reveal
                delay={0.3}
                className="overflow-hidden rounded-[1.5rem] shadow-xl shadow-emerald/15"
              >
                <motion.img
                  whileHover={{ scale: 1.05 }}
                  transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  src={third.url}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
              </Reveal>
            ) : (
              <Reveal
                delay={0.3}
                className="ornament-bg grid aspect-[4/5] place-items-center rounded-[1.5rem] text-gold"
              >
                <ArchMark className="size-16" strokeWidth={1} />
              </Reveal>
            )}
          </Parallax>
        </div>
      )}
    </div>
  );
}

export function Features({ features }: { features: SiteData['content']['features'] }) {
  const { t, lang } = useI18n();
  if (features.length === 0) return null;
  const cols =
    features.length % 4 === 0
      ? 'lg:grid-cols-4'
      : features.length === 2
        ? 'lg:max-w-4xl lg:mx-auto'
        : 'lg:grid-cols-3';
  return (
    <section id="services" className="ornament-light relative bg-cream/60 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.features.eyebrow} title={t.features.title} />
        <div className={`mt-16 grid gap-5 sm:grid-cols-2 ${cols}`}>
          {features.map((feature, i) => {
            const Icon = SERVICE_ICONS[feature.icon] ?? SERVICE_ICONS.star;
            return (
              <Reveal key={i} delay={(i % 4) * 0.08}>
                <article className="group relative h-full overflow-hidden rounded-[1.75rem] border border-sand bg-ivory/90 p-7 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:border-gold/60 hover:shadow-[0_30px_60px_-30px_rgb(15_76_58/0.35)] sm:p-8">
                  <div className="absolute -top-10 -right-10 size-32 rounded-full bg-gold/10 blur-2xl transition-colors duration-500 group-hover:bg-gold/25" />
                  {/* Ikonka ravoq (arka) shaklidagi ramkada — to'yxona peshtoqi kabi. */}
                  <span className="relative grid h-16 w-14 place-items-center rounded-t-full rounded-b-xl bg-emerald text-gold-light shadow-lg shadow-emerald/20 transition-transform duration-500 group-hover:-translate-y-1">
                    <span className="absolute inset-[3px] rounded-t-full rounded-b-[0.6rem] border border-gold/30" />
                    <Icon className="relative mt-1 size-6" strokeWidth={1.6} />
                  </span>
                  <h3 className="relative mt-6 font-display text-2xl font-medium text-ink">
                    {pick(feature.title, lang)}
                  </h3>
                  <p className="relative mt-3 leading-relaxed text-muted">
                    {pick(feature.text, lang)}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
