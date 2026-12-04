import { motion, useInView, useScroll, useTransform } from 'framer-motion';
import { Clock, LogIn, Mail, MapPin, Navigation, Phone } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { APP_URL, formatPhone, pick, type SiteData } from '../api';
import { useI18n } from '../i18n';
import { HallMap } from './HallMap';
import { Logo, type NavItem } from './Header';
import { InstagramIcon, Reveal, SectionHeading, TelegramIcon } from './ui';

const mapsSearch = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

const NUM = String.raw`(-?\d{1,3}\.\d+)`;

/**
 * Xarita havolasidan aniq koordinata (kenglik, uzunlik). Manzil matni bo'yicha qidiruv
 * O'zbekistonda ko'pincha boshqa joyni ko'rsatadi — havolada nuqta bo'lsa, pin aniq tushadi.
 * Google: `!3d<lat>!4d<lng>` (joyning o'zi), `@<lat>,<lng>`, `?q=<lat>,<lng>`.
 * Yandex: `ll=` / `pt=` / `whatshere[point]=` — tartib teskari: <lng>,<lat>.
 * Qisqa havolalarda (maps.app.goo.gl) nuqta yo'q — u holda manzil bo'yicha qidiriladi.
 */
function mapCoords(url: string): { lat: number; lng: number } | null {
  if (!url) return null;
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // buzuq % kodlash — havolani o'zicha tekshiramiz
  }
  const valid = (lat: number, lng: number) =>
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  const pair = (re: RegExp, swap = false) => {
    const m = decoded.match(re);
    if (!m) return null;
    const a = Number(m[1]);
    const b = Number(m[2]);
    return swap ? valid(b, a) : valid(a, b);
  };
  if (/yandex\./i.test(decoded)) {
    return (
      pair(new RegExp(String.raw`whatshere\[point\]=${NUM},${NUM}`), true) ??
      pair(new RegExp(String.raw`[?&]pt=${NUM},${NUM}`), true) ??
      pair(new RegExp(String.raw`[?&]ll=${NUM},${NUM}`), true)
    );
  }
  return (
    pair(new RegExp(String.raw`!3d${NUM}!4d${NUM}`)) ??
    pair(new RegExp(String.raw`[?&](?:q|query|destination|ll)=${NUM},\s*${NUM}`)) ??
    pair(new RegExp(String.raw`@${NUM},${NUM}`))
  );
}

const YANDEX = /^https:\/\/(?:[\w-]+\.)?yandex\.(?:ru|uz|com|kz|by)\/maps\//i;

/**
 * Saytga qo'yiladigan xarita manzili (iframe). Yandex havolasi bo'lsa — Yandex vidjeti:
 * tashkilot kartochkasi (`/maps/org/...`) yoki qisqa havola (`/maps/-/...`) koordinatasiz ham
 * aynan o'sha joyni ko'rsatadi. Aks holda — Google xaritasi (nuqta yoki manzil bo'yicha).
 */
function mapEmbed(mapUrl: string, address: string): string {
  const coords = mapCoords(mapUrl);
  // Nuqta ma'lum bo'lsa — Google (tez va hamma tarmoqda ochiladi); bo'lmasa Yandex vidjeti.
  if (YANDEX.test(mapUrl) && !coords) {
    const short = mapUrl.match(/\/maps\/-\/([\w-]+)/);
    if (short) return `https://yandex.ru/map-widget/v1/-/${short[1]}`;
    const org = mapUrl.match(/\/maps\/org\/([\w-]+)\/(\d+)/);
    if (org) return `https://yandex.ru/map-widget/v1/org/${org[1]}/${org[2]}/`;
  }
  const query = coords ? `${coords.lat},${coords.lng}` : address;
  if (!query) return '';
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=${coords ? 17 : 16}&output=embed`;
}

export function Contact({ data }: { data: SiteData }) {
  const { t, lang } = useI18n();
  const { contact, sections } = data.content;
  const address = pick(contact.address, lang);
  const hours = pick(contact.workingHours, lang);
  const location = contact.location;
  const directions =
    contact.mapUrl ||
    (location
      ? `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`
      : address
        ? mapsSearch(address)
        : '');
  const embed = mapEmbed(contact.mapUrl, address);
  const showMap = sections.map && (location !== null || embed.length > 0);
  const hasSocial = contact.instagram || contact.telegram || contact.email;

  return (
    <section id="contact" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.contact.eyebrow} title={t.contact.title} />

        <div
          className={`mt-16 grid gap-6 ${showMap ? 'lg:grid-cols-[0.85fr_1.15fr]' : 'mx-auto max-w-2xl'}`}
        >
          <Reveal className="grid gap-4 self-start">
            {(address || directions) && (
              <InfoCard icon={<MapPin className="size-5" />} label={t.contact.address}>
                {address && <p className="text-lg text-ink">{address}</p>}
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
            <Reveal delay={0.15} className="h-full">
              <MapFrame
                location={location}
                src={embed}
                title={t.contact.address}
                href={directions}
                name={data.brand.name}
                address={address}
              />
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Xarita oynasi. Admin nuqta qo'ygan bo'lsa — o'zimizning OpenStreetMap xaritasi (oltin pin);
 * bo'lmasa — Yandex/Google iframe. Tarmoqda bloklangan yoki sekin bo'lsa ham bo'sh oyna
 * ko'rinmaydi: ostida doim brendli zaxira ko'rinish va "Xaritada ochish" tugmasi turadi,
 * xarita yuklangach ustiga chiqadi. 12 soniyada yuklanmasa — xarita olib tashlanadi.
 */
function MapFrame({
  location,
  src,
  title,
  href,
  name,
  address,
}: {
  location: { lat: number; lng: number } | null;
  src: string;
  title: string;
  href: string;
  name: string;
  address: string;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '200px' });
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    if (!inView || state !== 'loading') return;
    const timer = window.setTimeout(() => setState('failed'), 12_000);
    return () => window.clearTimeout(timer);
  }, [inView, state]);

  return (
    <div
      ref={ref}
      className="relative isolate h-full min-h-[22rem] overflow-hidden rounded-[2rem] border border-sand bg-emerald shadow-[0_30px_60px_-40px_rgb(15_76_58/0.5)]"
    >
      {/* Zaxira ko'rinish — xarita kelmaguncha (yoki umuman kelmasa) shu turadi. */}
      <div className="ornament-bg absolute inset-0 grid place-items-center p-8 text-center">
        <div className="flex flex-col items-center">
          <span className="relative grid size-16 place-items-center rounded-full bg-gold text-emerald-night shadow-[0_15px_40px_-10px_rgb(201_162_75/0.9)]">
            {state === 'loading' && (
              <span className="absolute inset-0 animate-ping rounded-full bg-gold/40 [animation-duration:2.4s]" />
            )}
            <MapPin className="relative size-7" />
          </span>
          <p className="mt-5 font-display text-2xl text-ivory">{name}</p>
          {address && <p className="mt-2 max-w-sm text-ivory/70">{address}</p>}
          {state === 'loading' && (
            <p className="mt-2 text-sm text-ivory/50">{t.contact.mapLoading}</p>
          )}
          {href && (
            <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-6">
              <Navigation className="size-4" />
              {t.contact.openMap}
            </a>
          )}
        </div>
      </div>

      {inView && state !== 'failed' && location && (
        <div
          className={`absolute inset-0 bg-cream transition-opacity duration-700 ${
            state === 'ready' ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <HallMap
            lat={location.lat}
            lng={location.lng}
            name={name}
            address={address}
            directions={href}
            directionsLabel={t.contact.directions}
            onReady={() => setState('ready')}
          />
        </div>
      )}

      {inView && state !== 'failed' && !location && (
        <iframe
          title={title}
          src={src}
          onLoad={() => setState('ready')}
          className={`absolute inset-0 size-full bg-cream transition-opacity duration-700 ${
            state === 'ready' ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}

      {state === 'ready' && href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute top-4 right-4 z-[1000] inline-flex min-h-11 items-center gap-2 rounded-full bg-ivory/95 px-4 text-sm font-bold text-emerald shadow-lg backdrop-blur transition hover:bg-ivory"
        >
          <Navigation className="size-4" />
          {t.contact.openMap}
        </a>
      )}
    </div>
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
