import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, ChevronLeft, ChevronRight, Phone } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Lang, SiteCalendar } from '../api';
import { useI18n } from '../i18n';
import { Reveal, SectionHeading } from './ui';

type DayState = 'free' | 'partial' | 'busy' | 'out';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
/** "2027-06-14" → [2027, 5, 14] (oy 0 dan). */
const parse = (value: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return [y!, m! - 1, d!] as const;
};
const monthIndex = (y: number, m: number) => y * 12 + m;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
/** Dushanbadan boshlanadigan hafta: 0 — dushanba, 6 — yakshanba. */
const weekday = (y: number, m: number, d: number) =>
  (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;

function formatDay(value: string, lang: Lang, months: string[]): string {
  const [y, m, d] = parse(value);
  if (lang === 'ru') {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m, d)));
  }
  return `${d}-${months[m]?.toLowerCase()}, ${y}`;
}

export function Calendar({
  calendar,
  bookingEnabled,
  phone,
  onPick,
}: {
  calendar: SiteCalendar;
  bookingEnabled: boolean;
  phone: string | undefined;
  onPick: (date: string) => void;
}) {
  const { t, lang, fmt } = useI18n();
  const busy = useMemo(
    () => new Map(calendar.busy.map((day) => [day.date, day.halls])),
    [calendar.busy],
  );
  const [fromY, fromM] = parse(calendar.from);
  const [toY, toM] = parse(calendar.to);
  const minMonth = monthIndex(fromY, fromM);
  const maxMonth = monthIndex(toY, toM);
  const [month, setMonth] = useState(minMonth);
  const [selected, setSelected] = useState<string | null>(null);

  const stateOf = (date: string): DayState => {
    if (date < calendar.from || date > calendar.to) return 'out';
    const count = busy.get(date) ?? 0;
    if (count >= calendar.hallCount) return 'busy';
    return count > 0 ? 'partial' : 'free';
  };

  // Yaqin bo'sh shanba va yakshanbalar — to'ylar ko'pincha dam olish kunlari.
  const weekends = useMemo(() => {
    const result: string[] = [];
    const [y, m, d] = parse(calendar.from);
    const cursor = new Date(Date.UTC(y, m, d));
    for (let i = 0; i < 120 && result.length < 6; i += 1) {
      const date = cursor.toISOString().slice(0, 10);
      const dow = (cursor.getUTCDay() + 6) % 7;
      if (dow >= 5 && date <= calendar.to && (busy.get(date) ?? 0) < calendar.hallCount) {
        result.push(date);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return result;
  }, [busy, calendar.from, calendar.to, calendar.hallCount]);

  const select = (date: string) => {
    setSelected(date);
    const [y, m] = parse(date);
    const target = monthIndex(y, m);
    // Ikki oy ko'rinadi: tanlangan sana ko'rinmasa — o'sha oyga o'tamiz.
    if (target < month || target > month + 1) setMonth(Math.min(target, maxMonth));
  };

  const months = [month, month + 1].filter((value) => value <= maxMonth);

  return (
    <section id="calendar" className="relative bg-cream/50 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow={t.calendar.eyebrow}
          title={t.calendar.title}
          subtitle={t.calendar.subtitle}
        />

        <Reveal className="mx-auto mt-14 max-w-5xl rounded-[2rem] border border-sand bg-ivory p-3 shadow-[0_40px_80px_-50px_rgb(15_76_58/0.4)] min-[380px]:p-4 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMonth((m) => Math.max(minMonth, m - 1))}
              disabled={month <= minMonth}
              aria-label={t.calendar.prevMonth}
              className="grid size-11 cursor-pointer place-items-center rounded-full border border-sand text-ink transition hover:border-gold disabled:cursor-default disabled:opacity-30"
            >
              <ChevronLeft className="size-5" />
            </button>
            <Legend hallCount={calendar.hallCount} />
            <button
              type="button"
              onClick={() => setMonth((m) => Math.min(maxMonth, m + 1))}
              disabled={month >= maxMonth}
              aria-label={t.calendar.nextMonth}
              className="grid size-11 cursor-pointer place-items-center rounded-full border border-sand text-ink transition hover:border-gold disabled:cursor-default disabled:opacity-30"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>

          <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-14">
            {months.map((value, i) => (
              <Month
                key={value}
                year={Math.floor(value / 12)}
                month={value % 12}
                className={i === 1 ? 'hidden lg:block' : 'mx-auto w-full max-w-xl lg:max-w-none'}
                stateOf={stateOf}
                selected={selected}
                onSelect={select}
                busy={busy}
                hallCount={calendar.hallCount}
              />
            ))}
          </div>

          <AnimatePresence initial={false}>
            {selected && (
              <motion.div
                key="picked"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-emerald p-5 text-ivory sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div>
                    <p className="text-xs font-bold tracking-[0.2em] text-gold-light/80 uppercase">
                      {t.calendar.picked}
                    </p>
                    <p className="mt-1 font-display text-2xl">
                      {formatDay(selected, lang, t.calendar.months)}
                    </p>
                    {calendar.hallCount > 1 && (
                      <p className="mt-1 text-sm text-ivory/70">
                        {fmt(t.calendar.hallsFree, calendar.hallCount - (busy.get(selected) ?? 0))}
                      </p>
                    )}
                  </div>
                  {bookingEnabled ? (
                    <button type="button" onClick={() => onPick(selected)} className="btn btn-gold">
                      <CalendarCheck className="size-4" />
                      {t.calendar.book}
                    </button>
                  ) : (
                    phone && (
                      <a href={`tel:${phone}`} className="btn btn-gold">
                        <Phone className="size-4" />
                        {t.cta.call}
                      </a>
                    )
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Reveal>

        {weekends.length > 0 && (
          <Reveal delay={0.1} className="mx-auto mt-8 max-w-5xl">
            <p className="text-center text-sm font-bold tracking-[0.18em] text-muted uppercase">
              {t.calendar.weekends}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {weekends.map((date) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => select(date)}
                  className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    selected === date
                      ? 'border-emerald bg-emerald text-ivory'
                      : 'border-sand bg-ivory text-ink hover:border-gold'
                  }`}
                >
                  {formatDay(date, lang, t.calendar.months)}
                </button>
              ))}
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function Legend({ hallCount }: { hallCount: number }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold text-muted sm:text-sm">
      <span className="flex items-center gap-2">
        <span className="size-3 rounded-full border border-emerald/40 bg-ivory" />
        {t.calendar.free}
      </span>
      {hallCount > 1 && (
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-gold" />
          {t.calendar.partial}
        </span>
      )}
      <span className="flex items-center gap-2">
        <span className="size-3 rounded-full bg-sand" />
        {t.calendar.busy}
      </span>
    </div>
  );
}

function Month({
  year,
  month,
  className,
  stateOf,
  selected,
  onSelect,
  busy,
  hallCount,
}: {
  year: number;
  month: number;
  className: string;
  stateOf: (date: string) => DayState;
  selected: string | null;
  onSelect: (date: string) => void;
  busy: Map<string, number>;
  hallCount: number;
}) {
  const { t, fmt } = useI18n();
  const offset = weekday(year, month, 1);
  const total = daysIn(year, month);

  return (
    <div className={className}>
      <p className="text-center font-display text-2xl font-medium text-ink">
        {t.calendar.months[month]} {year}
      </p>
      <div className="mt-5 grid grid-cols-7 gap-1 text-center text-xs font-bold tracking-wider text-muted uppercase sm:gap-1.5">
        {t.calendar.weekdays.map((day, i) => (
          <span key={day} className={`py-1 ${i >= 5 ? 'text-gold-dark' : ''}`}>
            {day}
          </span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
        {Array.from({ length: offset }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const day = i + 1;
          const date = iso(year, month, day);
          const state = stateOf(date);
          const isSelected = selected === date;
          const label =
            state === 'busy'
              ? t.calendar.busy
              : state === 'partial'
                ? fmt(t.calendar.hallsFree, hallCount - (busy.get(date) ?? 0))
                : state === 'free'
                  ? t.calendar.free
                  : '';
          const base =
            'relative grid aspect-square place-items-center rounded-xl text-sm font-semibold transition sm:text-base';
          if (state === 'out' || state === 'busy') {
            return (
              <span
                key={date}
                aria-label={state === 'busy' ? `${day} — ${label}` : undefined}
                className={`${base} ${
                  state === 'busy' ? 'bg-sand/70 text-muted/70 line-through' : 'text-muted/35'
                }`}
              >
                {day}
              </span>
            );
          }
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              aria-label={`${day} — ${label}`}
              aria-pressed={isSelected}
              className={`${base} cursor-pointer ${
                isSelected
                  ? 'bg-emerald text-ivory shadow-lg shadow-emerald/30'
                  : 'border border-emerald/15 bg-ivory text-ink hover:border-gold hover:bg-gold/10'
              }`}
            >
              {day}
              {state === 'partial' && (
                <span
                  className={`absolute bottom-1 size-1.5 rounded-full sm:bottom-1.5 ${
                    isSelected ? 'bg-gold-light' : 'bg-gold'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
