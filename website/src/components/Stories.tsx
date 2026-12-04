import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus, Quote } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { pick, type SiteData } from '../api';
import { useI18n } from '../i18n';
import { Reveal, SectionHeading } from './ui';

const ease = [0.22, 1, 0.36, 1] as const;
const ROTATE_MS = 8000;

/** Mijozlar fikri — admin kiritgan haqiqiy fikrlar. Bo'sh bo'lsa bo'lim chiqmaydi. */
export function Testimonials({ items }: { items: SiteData['content']['testimonials'] }) {
  const { t, lang } = useI18n();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;
  const current = items[index % count]!;
  const go = (step: number) => setIndex((i) => (i + step + count) % count);

  return (
    <section
      id="testimonials"
      className="grain relative isolate overflow-hidden py-24 text-ivory sm:py-32"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <div className="ornament-bg absolute inset-0 -z-10" />
      <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
        <SectionHeading eyebrow={t.testimonials.eyebrow} title={t.testimonials.title} light />

        <Reveal className="relative mt-14">
          <Quote className="mx-auto size-12 text-gold/50" strokeWidth={1} />
          <div className="relative mt-6 grid min-h-[13rem] place-items-center sm:min-h-[11rem]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.figure
                key={index}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.6, ease }}
              >
                <blockquote className="font-display text-2xl leading-snug text-balance text-ivory/95 italic sm:text-3xl">
                  «{pick(current.text, lang)}»
                </blockquote>
                <figcaption className="mt-8">
                  <span className="block font-semibold tracking-wide text-gold-light">
                    {current.name}
                  </span>
                  {pick(current.caption, lang) && (
                    <span className="mt-1 block text-sm text-ivory/60">
                      {pick(current.caption, lang)}
                    </span>
                  )}
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>

          {count > 1 && (
            <div className="mt-10 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t.testimonials.prev}
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-ivory/25 text-ivory transition hover:border-gold-light hover:text-gold-light"
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="flex gap-1.5">
                {items.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`${i + 1} / ${count}`}
                    aria-current={i === index}
                    className="grid h-6 cursor-pointer place-items-center"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-all duration-500 ${
                        i === index ? 'w-7 bg-gold-light' : 'w-1.5 bg-ivory/40'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t.testimonials.next}
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-ivory/25 text-ivory transition hover:border-gold-light hover:text-gold-light"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}

/** Bron qilish tartibi: 4 qadam (doimiy matn, tarjimada). */
export function Steps() {
  const { t } = useI18n();
  return (
    <section id="steps" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.steps.eyebrow} title={t.steps.title} />
        <ol className="relative mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {/* Qadamlarni bog'lovchi oltin chiziq (kompyuterda). */}
          <span
            aria-hidden="true"
            className="absolute top-8 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-gold/0 via-gold/60 to-gold/0 lg:block"
          />
          {t.steps.items.map((step, i) => (
            <Reveal key={step.title} delay={i * 0.12}>
              <li className="relative text-center">
                <span className="relative mx-auto grid size-16 place-items-center rounded-full border border-gold/50 bg-ivory font-display text-2xl text-gold-dark shadow-[0_0_0_8px_var(--color-ivory)]">
                  {i + 1}
                </span>
                <h3 className="mt-6 font-display text-2xl font-medium text-ink">{step.title}</h3>
                <p className="mx-auto mt-3 max-w-xs leading-relaxed text-pretty text-muted">
                  {step.text}
                </p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Ko'p beriladigan savollar — akkordeon. */
export function Faq({ items }: { items: SiteData['content']['faq'] }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();
  if (items.length === 0) return null;
  return (
    <section id="faq" className="ornament-light relative bg-cream/50 py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.faq.eyebrow} title={t.faq.title} />
        <div className="mt-14 divide-y divide-sand overflow-hidden rounded-[1.75rem] border border-sand bg-ivory">
          {items.map((item, i) => {
            const expanded = open === i;
            const panelId = `${baseId}-${i}`;
            return (
              <div key={i}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setOpen(expanded ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-6 px-6 py-5 text-left font-display text-lg font-medium text-ink transition-colors hover:text-emerald sm:px-8 sm:py-6 sm:text-xl"
                  >
                    {pick(item.question, lang)}
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-full border transition-all duration-500 ${
                        expanded
                          ? 'rotate-45 border-emerald bg-emerald text-ivory'
                          : 'border-sand text-gold-dark'
                      }`}
                    >
                      <Plus className="size-4" />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      id={panelId}
                      role="region"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-6 leading-relaxed whitespace-pre-line text-muted sm:px-8 sm:pb-7">
                        {pick(item.answer, lang)}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
