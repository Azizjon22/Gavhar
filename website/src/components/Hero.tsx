import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Flower2, Leaf, type LucideIcon, Phone, Snowflake, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pick, type SiteData } from '../api';
import { useI18n } from '../i18n';
import type { Season } from '../lib/season';
import { NewYearTree } from './NewYearTree';
import { SantaSleigh } from './SantaSleigh';
import { Season3D } from './Season3D';
import { Magnetic, SplitWords } from './motion';

const SLIDE_MS = 7000;
const SEASON_ICONS: Record<Season, LucideIcon> = {
  winter: Snowflake,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
};
const ease = [0.22, 1, 0.36, 1] as const;

export function Hero({ data, season }: { data: SiteData; season: Season }) {
  const { t, lang } = useI18n();
  const { hero, sections } = data.content;
  const images = data.heroImages;
  const [index, setIndex] = useState(0);
  const phone = data.brand.phones[0];

  useEffect(() => {
    if (images.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % images.length), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [images.length]);

  // Keyingi slaydni oldindan yuklab qo'yamiz — almashganda oq chaqnash bo'lmasin.
  useEffect(() => {
    const next = images[(index + 1) % Math.max(images.length, 1)];
    if (next) new Image().src = next.url;
  }, [images, index]);

  const current = images[index];
  const title = pick(hero.title, lang);
  const SeasonIcon = SEASON_ICONS[season];
  // Qishda o'ngda archa turadi — noutbuk/planshetda matn unga chiqmasin.
  const winter = season === 'winter';

  return (
    <section
      id="top"
      className="grain relative isolate flex min-h-[100svh] items-end overflow-hidden"
    >
      {/* Fon: slaydshou yoki zumrad naqsh */}
      <div className="ornament-bg absolute inset-0 -z-20" />
      <AnimatePresence initial={false}>
        {current && (
          <motion.div
            key={current.url}
            className="absolute inset-0 -z-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.6, ease: 'easeInOut' }}
          >
            <img
              src={current.url}
              alt=""
              className="animate-kenburns size-full object-cover"
              fetchPriority={index === 0 ? 'high' : 'auto'}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <div
        className={`absolute inset-0 -z-10 bg-gradient-to-t from-emerald-night ${
          current
            ? 'via-emerald-night/60 to-emerald-night/50'
            : 'via-emerald-night/30 to-transparent'
        }`}
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_left,rgb(6_31_24/0.8),transparent_60%)]" />

      {/* Fasl nafasi: qishda sovuq-moviy, bahorda pushti, yozda oltin, kuzda qahrabo. */}
      <div className="season-haze absolute inset-0 -z-10" />
      {/* Qishda orqa fonda Qor bobo kiyiklari bilan chanada uchib o'tadi (qor oldida yog'adi). */}
      {winter && (
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <SantaSleigh />
          {/* Yangi yil archasi: kompyuterda o'ngda pastda, planshetda o'ngda yuqorida
              (matn ustidagi bo'sh joyda). Telefonda (yotiq holatda ham) — joy yo'q. */}
          <NewYearTree className="absolute right-[5%] top-[11%] hidden h-[40%] w-[44%] [@media(min-width:768px)_and_(min-height:560px)]:block lg:top-auto lg:right-[3%] lg:bottom-[5%] lg:h-[76%] lg:w-[36vw] xl:right-[6%] xl:w-[34vw]" />
        </div>
      )}

      {/* 3D fasl sahnasi: qor, o'rik gullari, atirgul gulbarglari yoki kuz barglari */}
      <Season3D
        season={season}
        className="absolute inset-0 z-0 [mask-image:linear-gradient(to_bottom,#000_35%,rgb(0_0_0/0.35)_80%)] lg:[mask-image:linear-gradient(to_right,rgb(0_0_0/0.45)_15%,#000_60%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pt-32 pb-16 sm:px-8 sm:pb-24 lg:pb-28">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.1, ease }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-ivory/20 bg-ivory/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-ivory/90 backdrop-blur-md"
        >
          <SeasonIcon className="season-icon size-3.5" />
          {t.season[season]}
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.2, ease }}
          className="eyebrow flex items-center gap-3 text-gold-light max-sm:tracking-[0.2em]"
        >
          <motion.span
            className="h-px w-6 shrink-0 origin-left bg-gold-light/70 sm:w-10"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.2, delay: 0.3, ease }}
          />
          {pick(hero.eyebrow, lang)}
        </motion.p>

        <h1
          className={`mt-6 max-w-4xl font-display text-[clamp(2.1rem,10.5vw,2.6rem)] leading-[1.05] font-medium text-balance text-ivory drop-shadow-[0_4px_30px_rgb(6_31_24/0.6)] sm:text-6xl lg:text-7xl xl:text-[5.5rem] ${winter ? 'lg:max-w-[58%] xl:max-w-4xl' : ''}`}
        >
          <SplitWords key={title} text={title} delay={0.35} />
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.9, ease }}
          className={`mt-7 max-w-2xl text-lg leading-relaxed text-pretty text-ivory/80 sm:text-xl ${winter ? 'lg:max-w-[48%] xl:max-w-xl' : ''}`}
        >
          {pick(hero.subtitle, lang)}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.1, ease }}
          className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          {sections.booking ? (
            <Magnetic>
              <a href="#booking" className="btn btn-gold w-full sm:w-auto">
                {t.cta.book}
              </a>
            </Magnetic>
          ) : (
            phone && (
              <Magnetic>
                <a href={`tel:${phone}`} className="btn btn-gold w-full sm:w-auto">
                  <Phone className="size-4" />
                  {t.cta.call}
                </a>
              </Magnetic>
            )
          )}
          {/* Kelin-kuyovning birinchi savoli — "sanamiz bo'shmi?" */}
          {data.calendar ? (
            <Magnetic>
              <a href="#calendar" className="btn btn-ghost-light w-full sm:w-auto">
                {t.cta.calendar}
              </a>
            </Magnetic>
          ) : (
            sections.packages &&
            data.packages.length > 0 && (
              <Magnetic>
                <a href="#packages" className="btn btn-ghost-light w-full sm:w-auto">
                  {t.cta.packages}
                </a>
              </Magnetic>
            )
          )}
        </motion.div>

        {images.length > 1 && (
          <div className="mt-14 flex items-center gap-2" role="tablist" aria-label="Slides">
            {images.map((image, i) => (
              <button
                key={image.url}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${i + 1} / ${images.length}`}
                onClick={() => setIndex(i)}
                className="group relative h-6 w-10 cursor-pointer"
              >
                <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 overflow-hidden rounded-full bg-ivory/25">
                  {i === index && (
                    <motion.span
                      key={index}
                      className="block h-full bg-gold-light"
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: SLIDE_MS / 1000, ease: 'linear' }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <a
        href="#about"
        className="absolute right-6 bottom-8 z-10 hidden flex-col items-center gap-3 text-ivory/60 transition-colors hover:text-ivory md:flex"
        aria-label={t.scroll}
      >
        <span className="text-[10px] font-bold tracking-[0.35em] uppercase [writing-mode:vertical-rl]">
          {t.scroll}
        </span>
        <ArrowDown className="animate-scroll-cue size-4" />
      </a>
    </section>
  );
}
