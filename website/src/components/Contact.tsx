import { motion, useScroll, useTransform } from 'framer-motion';
import { Clock, LogIn, Mail, MapPin, Navigation, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { APP_URL, formatPhone, pick, type SiteData } from '../api';
import { useI18n } from '../i18n';
import { Logo, type NavItem } from './Header';
import { InstagramIcon, Reveal, SectionHeading, TelegramIcon } from './ui';

const mapsSearch = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export function Contact({ data }: { data: SiteData }) {
  const { t, lang } = useI18n();
  const { contact, sections } = data.content;
  const address = pick(contact.address, lang);
  const hours = pick(contact.workingHours, lang);
  const directions = contact.mapUrl || (address ? mapsSearch(address) : '');
  const showMap = sections.map && address.length > 0;
  const hasSocial = contact.instagram || contact.telegram || contact.email;

  return (
    <section id="contact" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.contact.eyebrow} title={t.contact.title} />

        <div
          className={`mt-16 grid gap-6 ${showMap ? 'lg:grid-cols-[0.85fr_1.15fr]' : 'mx-auto max-w-2xl'}`}
        >
          <Reveal className="grid gap-4 self-start">
            {address && (
              <InfoCard icon={<MapPin className="size-5" />} label={t.contact.address}>
                <p className="text-lg text-ink">{address}</p>
                {directions && (
                  <a
                    href={directions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald hover:text-gold-dark"
                  >
                    <Navigation className="size-4" />
                    {t.contact.directions}
                  </a>
                )}
              </InfoCard>
            )}
            {data.brand.phones.length > 0 && (
              <InfoCard icon={<Phone className="size-5" />} label={t.contact.phones}>
                <div className="flex flex-col">
                  {data.brand.phones.map((phone) => (
                    <a
                      key={phone}
                      href={`tel:${phone}`}
                      className="inline-flex min-h-11 items-center self-start text-lg text-ink tabular-nums hover:text-emerald"
                    >
                      {formatPhone(phone)}
                    </a>
                  ))}
                </div>
              </InfoCard>
            )}
            {hours && (
              <InfoCard icon={<Clock className="size-5" />} label={t.contact.hours}>
                <p className="text-lg whitespace-pre-line text-ink">{hours}</p>
              </InfoCard>
            )}
            {hasSocial && (
              <InfoCard icon={<Mail className="size-5" />} label={t.contact.social}>
                <SocialLinks contact={contact} />
              </InfoCard>
            )}
          </Reveal>

          {showMap && (
            <Reveal
              delay={0.15}
              className="min-h-[22rem] overflow-hidden rounded-[2rem] border border-sand bg-cream shadow-[0_30px_60px_-40px_rgb(15_76_58/0.5)]"
            >
              <iframe
                title={t.contact.address}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=16&output=embed`}
                className="size-full min-h-[22rem] grayscale-[35%] contrast-[1.05]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}

function InfoCard({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-5 rounded-[1.5rem] border border-sand bg-white p-6 transition-colors hover:border-gold/50">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald text-gold-light">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="eyebrow text-muted">{label}</p>
        <div className="mt-2 break-words">{children}</div>
      </div>
    </div>
  );
}

function SocialLinks({
  contact,
  light = false,
}: {
  contact: SiteData['content']['contact'];
  light?: boolean;
}) {
  const base = `grid size-11 place-items-center rounded-full border transition-colors ${
    light
      ? 'border-ivory/20 text-ivory/80 hover:border-gold hover:text-gold-light'
      : 'border-sand text-ink hover:border-gold hover:text-gold-dark'
  }`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {contact.instagram && (
        <a
          href={contact.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className={base}
          aria-label="Instagram"
        >
          <InstagramIcon className="size-5" />
        </a>
      )}
      {contact.telegram && (
        <a
          href={contact.telegram}
          target="_blank"
          rel="noopener noreferrer"
          className={base}
          aria-label="Telegram"
        >
          <TelegramIcon className="size-5" />
        </a>
      )}
      {contact.email && (
        <a href={`mailto:${contact.email}`} className={base} aria-label="Email">
          <Mail className="size-5" />
        </a>
      )}
    </div>
  );
}

export function Footer({ data, nav }: { data: SiteData; nav: NavItem[] }) {
  const { t } = useI18n();
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden bg-emerald-night text-ivory">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
      <Marquee name={data.brand.name} />
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.2fr_1fr_auto] md:items-start">
        <div>
          <Logo brand={data.brand} light />
          <p className="mt-4 max-w-sm text-ivory/60">{t.footer.made}</p>
          <div className="mt-6">
            <SocialLinks contact={data.content.contact} light />
          </div>
        </div>
        <nav className="grid grid-cols-2 gap-x-6 text-sm" aria-label="Footer">
          {nav.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="flex min-h-11 items-center text-ivory/70 transition-colors hover:text-gold-light"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex flex-col text-sm md:items-end">
          {data.brand.phones.map((phone) => (
            <a
              key={phone}
              href={`tel:${phone}`}
              className="inline-flex min-h-11 items-center self-start font-display text-xl text-ivory tabular-nums hover:text-gold-light md:self-auto"
            >
              {formatPhone(phone)}
            </a>
          ))}
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-xs text-ivory/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {year} {data.brand.name}. {t.footer.rights}
          </p>
          <a
            href={APP_URL}
            rel="nofollow"
            className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-ivory/55 transition-colors hover:text-gold-light sm:self-auto"
          >
            <LogIn className="size-3.5" />
            {t.footer.staff}
          </a>
        </div>
      </div>
    </footer>
  );
}

function Marquee({ name }: { name: string }) {
  const { scrollYProgress } = useScroll();
  const x = useTransform(scrollYProgress, [0.6, 1], ['0%', '-12%']);
  const words = Array.from({ length: 6 }, () => name);
  return (
    <div className="overflow-hidden border-b border-ivory/10 py-8" aria-hidden="true">
      <motion.div style={{ x }} className="flex whitespace-nowrap">
        {words.map((word, i) => (
          <span
            key={i}
            className="flex items-center font-display text-6xl font-medium text-ivory/[0.06] italic sm:text-8xl"
          >
            {word}
            <span className="mx-8 text-gold/20">✦</span>
          </span>
        ))}
      </motion.div>
    </div>
  );
}
