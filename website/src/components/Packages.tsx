import { ArrowUpRight, Check, Crown, Users, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { formatSum, type SitePackage } from '../api';
import { useI18n } from '../i18n';
import { Modal } from './Modal';
import { Tilt } from './motion';
import { ArchMark, Reveal, SectionHeading } from './ui';

export function Packages({
  packages,
  bookingEnabled,
  phone,
  onChoose,
}: {
  packages: SitePackage[];
  bookingEnabled: boolean;
  phone: string | undefined;
  onChoose: (pkg: SitePackage) => void;
}) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<SitePackage | null>(null);
  // O'rtadagi (yoki badge'li) paket — ajratib ko'rsatiladi.
  const featuredIndex = Math.max(
    packages.findIndex((pkg) => pkg.badge),
    packages.length >= 3 ? 1 : -1,
  );

  return (
    <section id="packages" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow={t.packages.eyebrow}
          title={t.packages.title}
          subtitle={t.packages.subtitle}
        />

        {packages.length === 0 ? (
          <p className="mt-14 text-center text-muted">{t.packages.empty}</p>
        ) : (
          <div
            className={`mt-16 flex flex-wrap items-stretch justify-center gap-6 ${
              packages.length === 1
                ? 'mx-auto max-w-md'
                : packages.length === 2
                  ? 'mx-auto max-w-4xl'
                  : ''
            }`}
          >
            {/* flex + justify-center: toq sonli paketda oxirgisi yolg'iz chapda qolmaydi, o'rtaga turadi. */}
            {packages.map((pkg, i) => (
              <Reveal
                key={pkg.id}
                delay={(i % 3) * 0.12}
                className={`h-full w-full ${
                  packages.length === 1
                    ? ''
                    : packages.length === 2
                      ? 'md:w-[calc((100%-1.5rem)/2)]'
                      : 'md:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]'
                }`}
              >
                <Tilt className="h-full rounded-[2rem]">
                  <PackageCard
                    pkg={pkg}
                    featured={i === featuredIndex}
                    onDetails={() => setSelected(pkg)}
                    onChoose={() =>
                      bookingEnabled ? onChoose(pkg) : phone && window.open(`tel:${phone}`, '_self')
                    }
                  />
                </Tilt>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        label={selected?.name ?? ''}
        closeLabel={t.gallery.close}
      >
        {selected && (
          <PackageDetails
            pkg={selected}
            onChoose={() => {
              const pkg = selected;
              setSelected(null);
              if (bookingEnabled) onChoose(pkg);
              else if (phone) window.open(`tel:${phone}`, '_self');
            }}
          />
        )}
      </Modal>
    </section>
  );
}

function PriceLine({ pkg, light }: { pkg: SitePackage; light: boolean }) {
  const { t, lang } = useI18n();
  if (pkg.price === null) {
    return (
      <p className={`text-sm font-semibold ${light ? 'text-gold-light' : 'text-gold-dark'}`}>
        {t.packages.priceOnRequest}
      </p>
    );
  }
  // Kelin-kuyovlar to'yxonalarni ko'pincha "bir kishi uchun" narx bilan solishtiradi.
  const perGuest =
    pkg.guestCount > 0 ? Math.round(Number(pkg.price) / pkg.guestCount / 1000) * 1000 : 0;
  return (
    <div>
      <p>
        <span
          className={`font-display text-3xl font-semibold ${light ? 'text-ivory' : 'text-ink'}`}
        >
          {formatSum(pkg.price, lang)}
        </span>
        <span className={`ml-2 text-sm ${light ? 'text-ivory/60' : 'text-muted'}`}>
          / {t.packages.perEvent}
        </span>
      </p>
      {perGuest > 0 && (
        <p className={`mt-1 text-sm font-semibold ${light ? 'text-gold-light' : 'text-gold-dark'}`}>
          ≈ {formatSum(String(perGuest), lang)} {t.packages.perGuest}
        </p>
      )}
    </div>
  );
}

function PackageCard({
  pkg,
  featured,
  onDetails,
  onChoose,
}: {
  pkg: SitePackage;
  featured: boolean;
  onDetails: () => void;
  onChoose: () => void;
}) {
  const { t, lang, fmt } = useI18n();
  const light = featured;
  const preview = pkg.sections.slice(0, 5);

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-[2rem] transition-all duration-500 hover:-translate-y-1.5 ${
        featured
          ? 'bg-emerald text-ivory shadow-[0_40px_80px_-40px_rgb(15_76_58/0.9)] ring-1 ring-gold/40'
          : 'border border-sand bg-white hover:border-gold/50 hover:shadow-[0_30px_60px_-35px_rgb(15_76_58/0.45)]'
      }`}
    >
      <button
        type="button"
        onClick={onDetails}
        className="relative block cursor-pointer overflow-hidden text-left"
        aria-label={t.packages.details}
      >
        {pkg.cover ? (
          <img
            src={pkg.cover.url}
            alt=""
            loading="lazy"
            className="aspect-[16/10] w-full object-cover transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-105"
          />
        ) : (
          <div className="ornament-bg grid aspect-[16/10] place-items-center text-gold/70">
            <ArchMark className="size-16" strokeWidth={1} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        {pkg.badge && (
          <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-emerald-night shadow-lg">
            <Crown className="size-3.5" />
            {pkg.badge}
          </span>
        )}
        <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
          <Users className="size-3.5" />
          {fmt(t.packages.guests, pkg.guestCount)}
        </span>
      </button>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <p className={`eyebrow ${light ? 'text-gold-light' : 'text-gold-dark'}`}>
          {pkg.packageType === 'FULL' ? t.packages.full : t.packages.food}
        </p>
        <h3
          className={`mt-2 font-display text-3xl font-medium ${light ? 'text-ivory' : 'text-ink'}`}
        >
          {pkg.name}
        </h3>
        {pkg.description && (
          <p
            className={`mt-3 line-clamp-3 leading-relaxed ${light ? 'text-ivory/70' : 'text-muted'}`}
          >
            {pkg.description}
          </p>
        )}

        {preview.length > 0 && (
          <ul className="mt-6 space-y-2.5">
            {preview.map((section) => (
              <li key={section.nameUz} className="flex items-start gap-3 text-sm">
                <Check
                  className={`mt-0.5 size-4 shrink-0 ${light ? 'text-gold-light' : 'text-emerald'}`}
                />
                <span className={light ? 'text-ivory/85' : 'text-ink/80'}>
                  {lang === 'ru' ? section.nameRu || section.nameUz : section.nameUz}
                  <span className={light ? 'text-ivory/50' : 'text-muted'}>
                    {' '}
                    · {fmt(t.packages.kinds, section.kindsCount)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className={`mt-auto border-t pt-6 ${light ? 'border-ivory/15' : 'border-sand'}`}>
          <PriceLine pkg={pkg} light={light} />
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={onChoose}
              className={`btn min-w-0 flex-1 px-5 ${featured ? 'btn-gold' : 'btn-emerald'}`}
            >
              {t.packages.choose}
            </button>
            <button
              type="button"
              onClick={onDetails}
              className={`btn shrink-0 px-4 ${featured ? 'btn-ghost-light' : 'btn-outline'}`}
              aria-label={t.packages.details}
              title={t.packages.details}
            >
              <ArrowUpRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function PackageDetails({ pkg, onChoose }: { pkg: SitePackage; onChoose: () => void }) {
  const { t, lang, fmt } = useI18n();
  return (
    <div>
      {pkg.cover ? (
        <img src={pkg.cover.url} alt="" className="aspect-[16/8] w-full object-cover" />
      ) : (
        <div className="ornament-bg grid aspect-[16/7] place-items-center text-gold/70">
          <ArchMark className="size-14" strokeWidth={1} />
        </div>
      )}
      <div className="p-6 sm:p-9">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-ink">
            <Users className="size-3.5" />
            {fmt(t.packages.guests, pkg.guestCount)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-ink">
            <UtensilsCrossed className="size-3.5" />
            {pkg.packageType === 'FULL' ? t.packages.full : t.packages.food}
          </span>
          {pkg.badge && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-emerald-night">
              <Crown className="size-3.5" />
              {pkg.badge}
            </span>
          )}
        </div>
        <h3 className="mt-4 font-display text-4xl font-medium text-ink">{pkg.name}</h3>
        {pkg.description && (
          <p className="mt-3 leading-relaxed whitespace-pre-line text-muted">{pkg.description}</p>
        )}

        <div className="mt-8 space-y-6">
          {pkg.sections.map((section) => (
            <div key={section.nameUz}>
              <h4 className="flex items-center gap-3 text-sm font-bold tracking-wider text-emerald uppercase">
                {lang === 'ru' ? section.nameRu || section.nameUz : section.nameUz}
                <span className="h-px flex-1 bg-sand" />
                <span className="font-semibold text-muted normal-case">
                  {fmt(t.packages.kinds, section.kindsCount)}
                </span>
              </h4>
              {section.items.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {section.items.map((item) => (
                    <li
                      key={item}
                      className="rounded-full border border-sand bg-white px-3 py-1.5 text-sm text-ink/80"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 -mx-6 mt-8 flex flex-col gap-4 border-t border-sand bg-ivory/95 px-6 pt-5 pb-1 backdrop-blur sm:-mx-9 sm:flex-row sm:items-center sm:justify-between sm:px-9">
          <PriceLine pkg={pkg} light={false} />
          <button type="button" onClick={onChoose} className="btn btn-emerald">
            {t.packages.choose}
          </button>
        </div>
      </div>
    </div>
  );
}
