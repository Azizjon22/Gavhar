import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { pick, siteApi, type SiteData, type SiteHall, type SitePackage } from './api';
import { About, Features, Stats } from './components/About';
import { Booking, type BookingPreset } from './components/Booking';
import { Calendar } from './components/Calendar';
import { Contact, Footer } from './components/Contact';
import { FloatingCall } from './components/FloatingCall';
import { Gallery } from './components/Gallery';
import { Header, type NavItem } from './components/Header';
import { Halls } from './components/Halls';
import { Hero } from './components/Hero';
import { ScrollProgress } from './components/motion';
import { Packages } from './components/Packages';
import { Faq, Steps, Testimonials } from './components/Stories';
import { ArchMark } from './components/ui';
import { useI18n } from './i18n';
import { initSmoothScroll, scrollToId } from './lib/scroll';
import { currentSeason } from './lib/season';

function setMeta(selector: string, value: string) {
  document.querySelector(selector)?.setAttribute('content', value);
}

export function App() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<SiteData | null>(null);
  const [failed, setFailed] = useState(false);
  const [preset, setPreset] = useState<BookingPreset | null>(null);
  // Sayt hozirgi faslga "kiyinadi": rang tusi (CSS) va bosh ekrandagi 3D sahna.
  const [season] = useState(currentSeason);
  useEffect(() => {
    document.documentElement.dataset.season = season;
  }, [season]);

  const load = useCallback(() => {
    setFailed(false);
    siteApi
      .load()
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  // Silliq skroll — ma'lumot kelib, sahifa chizilgandan keyin.
  const ready = data !== null;
  useEffect(() => (ready ? initSmoothScroll() : undefined), [ready]);

  // Admin panelda yozilgan SEO matni — sarlavha va ijtimoiy tarmoq kartasi.
  useEffect(() => {
    if (!data) return;
    const title = pick(data.content.seo.title, lang) || data.brand.name;
    const description = pick(data.content.seo.description, lang);
    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    const image = data.heroImages[0]?.url;
    if (image) setMeta('meta[property="og:image"]', image);
  }, [data, lang]);

  const nav = useMemo<NavItem[]>(() => {
    if (!data) return [];
    const { sections } = data.content;
    const hasHalls = sections.halls && data.halls.length > 0;
    return [
      // Zallar bo'lsa "Biz haqimizda" menyuda ortiqcha — joy tejaymiz.
      { id: 'about', label: t.nav.about, show: !hasHalls },
      { id: 'halls', label: t.nav.halls, show: hasHalls },
      {
        id: 'packages',
        label: t.nav.packages,
        show: sections.packages && data.packages.length > 0,
      },
      { id: 'calendar', label: t.nav.calendar, show: data.calendar !== null },
      { id: 'gallery', label: t.nav.gallery, show: sections.gallery && data.albums.length > 0 },
      { id: 'faq', label: t.nav.faq, show: data.content.faq.length > 0 },
      { id: 'contact', label: t.nav.contact, show: true },
    ]
      .filter((item) => item.show)
      .map(({ id, label }) => ({ id, label }));
  }, [data, t]);

  const choosePackage = useCallback(
    (pkg: SitePackage) => {
      setPreset({ text: `${t.booking.packagePrefix}${pkg.name}`, nonce: Date.now() });
      scrollToId('booking');
    },
    [t],
  );
  const chooseHall = useCallback(
    (hall: SiteHall) => {
      setPreset({ text: `${t.booking.hallPrefix}${hall.name}`, nonce: Date.now() });
      scrollToId('booking');
    },
    [t],
  );
  const chooseDate = useCallback((date: string) => {
    setPreset({ date, nonce: Date.now() });
    scrollToId('booking');
  }, []);

  if (!data)
    return (
      <Splash
        failed={failed}
        onRetry={load}
        retryLabel={t.retry}
        message={failed ? t.loadError : t.loading}
      />
    );

  const { sections } = data.content;
  const phone = data.brand.phones[0];

  return (
    <>
      <ScrollProgress />
      <Header brand={data.brand} nav={nav} />
      <main>
        <Hero data={data} season={season} />
        <Stats stats={data.content.stats} />
        <About data={data} />
        {sections.halls && (
          <Halls
            halls={data.halls}
            calendarEnabled={data.calendar !== null}
            onChoose={chooseHall}
          />
        )}
        <Features features={data.content.features} />
        {sections.packages && data.packages.length > 0 && (
          <Packages
            packages={data.packages}
            bookingEnabled={sections.booking}
            phone={phone}
            onChoose={choosePackage}
          />
        )}
        {data.calendar && (
          <Calendar
            calendar={data.calendar}
            bookingEnabled={sections.booking}
            phone={phone}
            onPick={chooseDate}
          />
        )}
        {sections.gallery && data.albums.length > 0 && <Gallery albums={data.albums} />}
        <Testimonials items={data.content.testimonials} />
        <Steps />
        <Faq items={data.content.faq} />
        <Booking enabled={sections.booking} phones={data.brand.phones} preset={preset} />
        <Contact data={data} />
      </main>
      <Footer data={data} nav={nav} />
      <FloatingCall phone={phone} />
    </>
  );
}

function Splash({
  failed,
  onRetry,
  retryLabel,
  message,
}: {
  failed: boolean;
  onRetry: () => void;
  retryLabel: string;
  message: string;
}) {
  return (
    <div className="ornament-bg grain relative flex min-h-[100svh] flex-col items-center justify-center gap-6 px-6 text-center text-ivory">
      <motion.div
        animate={failed ? { opacity: 1 } : { opacity: [0.5, 1, 0.5], scale: [1, 1.05, 1] }}
        transition={{ duration: 2.4, repeat: failed ? 0 : Infinity, ease: 'easeInOut' }}
        className="text-gold"
      >
        <ArchMark className="size-16" strokeWidth={1} />
      </motion.div>
      <p className="font-display text-3xl tracking-wide">Gavhar</p>
      <p className={failed ? 'max-w-sm text-ivory/80' : 'eyebrow text-ivory/50'} role="status">
        {message}
      </p>
      {failed && (
        <button type="button" onClick={onRetry} className="btn btn-gold">
          {retryLabel}
        </button>
      )}
    </div>
  );
}
