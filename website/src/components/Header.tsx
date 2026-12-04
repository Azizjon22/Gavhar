import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Phone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatPhone, type SiteData } from '../api';
import { useI18n } from '../i18n';
import { lockScroll, scrollToId, unlockScroll } from '../lib/scroll';
import { Monogram } from './ui';

export interface NavItem {
  id: string;
  label: string;
}

export function Logo({ brand, light }: { brand: SiteData['brand']; light: boolean }) {
  return (
    <a href="#top" className="group flex min-w-0 items-center gap-3" aria-label={brand.name}>
      {brand.logo ? (
        <img
          src={brand.logo.thumbUrl}
          alt=""
          className="size-10 shrink-0 rounded-full object-cover ring-1 ring-gold/50"
        />
      ) : (
        <Monogram
          name={brand.name}
          className="size-10 shrink-0 text-xl text-gold transition-transform duration-700 group-hover:scale-105"
        />
      )}
      <span
        className={`truncate font-display text-xl font-semibold tracking-wide transition-colors ${
          light ? 'text-ivory' : 'text-ink'
        }`}
      >
        {brand.name}
      </span>
    </a>
  );
}

export function Header({ brand, nav }: { brand: SiteData['brand']; nav: NavItem[] }) {
  const { t, lang, setLang } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const phone = brand.phones[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    lockScroll();
    return unlockScroll;
  }, [open]);

  const solid = scrolled || open;
  const toggleLang = () => setLang(lang === 'uz' ? 'ru' : 'uz');

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        solid
          ? 'border-b border-sand/70 bg-ivory/85 shadow-[0_8px_30px_-20px_rgb(16_35_28/0.4)] backdrop-blur-xl'
          : 'bg-gradient-to-b from-emerald-night/50 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo brand={brand} light={!solid} />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {nav.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                solid ? 'text-ink/75 hover:text-emerald' : 'text-ivory/80 hover:text-ivory'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className={`grid h-11 min-w-11 place-items-center rounded-full px-3 text-xs font-bold tracking-widest uppercase transition-colors ${
              solid ? 'text-ink/70 hover:text-emerald' : 'text-ivory/80 hover:text-ivory'
            }`}
            aria-label={t.lang}
          >
            {lang === 'uz' ? 'RU' : 'UZ'}
          </button>
          {phone && (
            <a
              href={`tel:${phone}`}
              className={`hidden items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition-all md:inline-flex ${
                solid
                  ? 'bg-emerald text-ivory hover:bg-emerald-deep'
                  : 'border border-ivory/30 text-ivory backdrop-blur hover:bg-ivory/10'
              }`}
            >
              <Phone className="size-4" />
              {formatPhone(phone)}
            </a>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className={`grid size-11 place-items-center rounded-full lg:hidden ${solid ? 'text-ink' : 'text-ivory'}`}
            aria-label={t.menu}
            aria-expanded={open}
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-sand/70 bg-ivory lg:hidden"
            aria-label="Mobile"
          >
            <div
              data-lenis-prevent
              className="flex max-h-[calc(100dvh-4.5rem)] flex-col gap-1 overflow-y-auto px-5 py-6"
            >
              {nav.map((item, index) => (
                <motion.a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    setOpen(false);
                    // Menyu yopilib, skroll qulfi ochilgach aylantiramiz.
                    window.setTimeout(() => scrollToId(item.id), 60);
                  }}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * index + 0.1 }}
                  className="border-b border-sand/60 py-4 font-display text-2xl text-ink"
                >
                  {item.label}
                </motion.a>
              ))}
              {phone && (
                <a href={`tel:${phone}`} className="btn btn-emerald mt-6">
                  <Phone className="size-4" />
                  {formatPhone(phone)}
                </a>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
