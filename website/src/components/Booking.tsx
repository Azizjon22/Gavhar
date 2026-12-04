import { AnimatePresence, motion } from 'framer-motion';
import { Check, LoaderCircle, Phone, Send } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ApiError, formatPhone, siteApi } from '../api';
import { useI18n } from '../i18n';
import { ArchMark, Reveal, SectionHeading } from './ui';

/** Foydalanuvchi faqat 9 raqamni yozadi: "90 123 45 67". */
const formatLocal = (digits: string) =>
  [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(' ');

const todayIso = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export interface BookingPreset {
  text?: string;
  date?: string;
  nonce: number;
}

interface Errors {
  fullName?: string;
  phone?: string;
  form?: string;
}

export function Booking({
  enabled,
  phones,
  preset,
}: {
  enabled: boolean;
  phones: string[];
  /**
   * Boshqa bo'limdan kelgan tanlov: paket/zal nomi xabarga qo'shiladi, kalendardagi sana
   * esa sana maydoniga yoziladi.
   */
  preset: BookingPreset | null;
}) {
  const { t } = useI18n();
  const [fullName, setFullName] = useState('');
  const [digits, setDigits] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [guests, setGuests] = useState('');
  const [message, setMessage] = useState('');
  const [company, setCompany] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!preset) return;
    const { text, date } = preset;
    if (text) {
      setMessage((current) =>
        current.includes(text) ? current : `${text}${current ? `\n${current}` : ''}`,
      );
    }
    if (date) setEventDate(date);
    setStatus('idle');
    // Formaga silliq tushgandan keyin ism maydoniga fokus.
    const timer = window.setTimeout(() => nameInput.current?.focus({ preventScroll: true }), 700);
    return () => window.clearTimeout(timer);
  }, [preset]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    if (fullName.trim().length < 2) next.fullName = t.booking.errorName;
    if (digits.length !== 9) next.phone = t.booking.errorPhone;
    setErrors(next);
    if (next.fullName || next.phone) return;

    setStatus('sending');
    try {
      await siteApi.sendLead({
        fullName: fullName.trim(),
        phone: `+998${digits}`,
        eventDate: eventDate || undefined,
        guestCount: guests ? Number(guests) : undefined,
        message: message.trim() || undefined,
        company: company || undefined,
      });
      setStatus('done');
      setFullName('');
      setDigits('');
      setEventDate('');
      setGuests('');
      setMessage('');
    } catch (error) {
      setStatus('idle');
      setErrors({
        form:
          error instanceof ApiError && error.status === 429
            ? t.booking.errorRate
            : t.booking.errorGeneric,
      });
    }
  };

  return (
    <section id="booking" className="grain relative isolate overflow-hidden py-24 sm:py-32">
      <div className="ornament-bg absolute inset-0 -z-10" />
      <ArchMark
        className="pointer-events-none absolute -bottom-10 -left-16 -z-10 size-[30rem] text-gold/10"
        strokeWidth={0.4}
      />

      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20">
        <div>
          <SectionHeading
            eyebrow={t.booking.eyebrow}
            title={enabled ? t.booking.title : t.booking.disabledTitle}
            subtitle={enabled ? t.booking.subtitle : t.booking.disabledText}
            light
            align="left"
          />
          {phones.length > 0 && (
            <Reveal delay={0.2} className="mt-10 flex flex-col gap-3">
              {phones.map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone}`}
                  className="group inline-flex w-fit items-center gap-4 text-ivory transition-colors hover:text-gold-light"
                >
                  <span className="grid size-12 place-items-center rounded-full border border-gold/40 text-gold-light transition-colors group-hover:bg-gold group-hover:text-emerald-night">
                    <Phone className="size-5" />
                  </span>
                  <span className="font-display text-2xl tracking-wide">{formatPhone(phone)}</span>
                </a>
              ))}
            </Reveal>
          )}
        </div>

        {enabled && (
          <Reveal delay={0.1}>
            <div className="relative rounded-[2rem] border border-ivory/15 bg-ivory/[0.06] p-6 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] backdrop-blur-xl sm:p-10">
              <AnimatePresence mode="wait" initial={false}>
                {status === 'done' ? (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex min-h-[26rem] flex-col items-center justify-center text-center"
                    role="status"
                  >
                    <motion.span
                      initial={{ scale: 0, rotate: -30 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.1 }}
                      className="grid size-20 place-items-center rounded-full bg-gold text-emerald-night shadow-[0_0_60px_rgb(201_162_75/0.5)]"
                    >
                      <Check className="size-10" strokeWidth={2.5} />
                    </motion.span>
                    <h3 className="mt-8 font-display text-3xl text-ivory">
                      {t.booking.successTitle}
                    </h3>
                    <p className="mt-3 max-w-sm text-ivory/70">{t.booking.successText}</p>
                    <button
                      type="button"
                      onClick={() => setStatus('idle')}
                      className="btn btn-ghost-light mt-8"
                    >
                      {t.booking.again}
                    </button>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={submit}
                    noValidate
                    className="grid gap-5"
                  >
                    <Field label={t.booking.name} error={errors.fullName} htmlFor="lead-name">
                      <input
                        ref={nameInput}
                        id="lead-name"
                        className="field"
                        autoComplete="name"
                        maxLength={80}
                        value={fullName}
                        aria-invalid={Boolean(errors.fullName)}
                        onChange={(event) => {
                          setFullName(event.target.value);
                          if (errors.fullName) setErrors((e) => ({ ...e, fullName: undefined }));
                        }}
                      />
                    </Field>

                    <Field label={t.booking.phone} error={errors.phone} htmlFor="lead-phone">
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-ivory/60">
                          +998
                        </span>
                        <input
                          id="lead-phone"
                          className="field pl-16 tabular-nums"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          placeholder="90 123 45 67"
                          value={formatLocal(digits)}
                          aria-invalid={Boolean(errors.phone)}
                          onChange={(event) => {
                            let raw = event.target.value.replace(/\D/g, '');
                            // To'liq raqam yopishtirilsa (+998901234567) — 998 ni olib tashlaymiz.
                            if (raw.length > 9 && raw.startsWith('998')) raw = raw.slice(3);
                            setDigits(raw.slice(0, 9));
                            if (errors.phone) setErrors((e) => ({ ...e, phone: undefined }));
                          }}
                        />
                      </div>
                    </Field>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label={t.booking.date} htmlFor="lead-date">
                        <input
                          id="lead-date"
                          className="field"
                          type="date"
                          min={todayIso()}
                          value={eventDate}
                          onChange={(event) => setEventDate(event.target.value)}
                        />
                      </Field>
                      <Field label={t.booking.guests} htmlFor="lead-guests">
                        <input
                          id="lead-guests"
                          className="field tabular-nums"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={5000}
                          placeholder="300"
                          value={guests}
                          onChange={(event) =>
                            setGuests(event.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                        />
                      </Field>
                    </div>

                    <Field label={t.booking.message} htmlFor="lead-message">
                      <textarea
                        id="lead-message"
                        className="field min-h-28 resize-y"
                        maxLength={1000}
                        placeholder={t.booking.messagePlaceholder}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                      />
                    </Field>

                    {/* Botlar uchun tuzoq: odam ko'rmaydi, ekran o'quvchi ham o'tkazib yuboradi. */}
                    <div
                      className="absolute -left-[9999px] h-px w-px overflow-hidden"
                      aria-hidden="true"
                    >
                      <label>
                        Company
                        <input
                          tabIndex={-1}
                          autoComplete="off"
                          value={company}
                          onChange={(event) => setCompany(event.target.value)}
                        />
                      </label>
                    </div>

                    {errors.form && (
                      <p
                        role="alert"
                        className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100"
                      >
                        {errors.form}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="btn btn-gold mt-2 w-full"
                      disabled={status === 'sending'}
                    >
                      {status === 'sending' ? (
                        <>
                          <LoaderCircle className="size-4 animate-spin" />
                          {t.booking.sending}
                        </>
                      ) : (
                        <>
                          <Send className="size-4" />
                          {t.booking.submit}
                        </>
                      )}
                    </button>
                    <p className="text-center text-xs text-ivory/50">{t.booking.privacy}</p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-w-0 gap-2">
      <label
        htmlFor={htmlFor}
        className="text-xs font-bold tracking-[0.15em] text-ivory/70 uppercase"
      >
        {label}
      </label>
      {children}
      {error && <p className="text-sm text-red-200">{error}</p>}
    </div>
  );
}
