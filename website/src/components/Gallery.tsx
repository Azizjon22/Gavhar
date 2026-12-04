import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SiteAlbum, SiteMedia } from '../api';
import { useI18n } from '../i18n';
import { Modal } from './Modal';
import { Ring3D } from './Ring3D';
import { Reveal, SectionHeading } from './ui';

const PAGE = 12;

export function Gallery({ albums }: { albums: SiteAlbum[] }) {
  const { t } = useI18n();
  const [albumId, setAlbumId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const items = useMemo<SiteMedia[]>(() => {
    if (albumId) return albums.find((album) => album.id === albumId)?.items ?? [];
    return albums.flatMap((album) => album.items);
  }, [albums, albumId]);
  const visible = items.slice(0, limit);
  const allItems = useMemo(() => albums.flatMap((album) => album.items), [albums]);

  const openFromRing = (id: string) => {
    setAlbumId(null);
    setOpenIndex(allItems.findIndex((item) => item.id === id));
  };

  const selectAlbum = (id: string | null) => {
    setAlbumId(id);
    setLimit(PAGE);
  };

  return (
    <section
      id="gallery"
      className="relative overflow-hidden bg-emerald-night py-24 text-ivory sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(201_162_75/0.12),transparent_55%)]" />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow={t.gallery.eyebrow} title={t.gallery.title} light />
      </div>

      <Ring3D items={allItems} onOpen={openFromRing} />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        {albums.length > 1 && (
          <Reveal className="mt-12 flex flex-wrap justify-center gap-2">
            <FilterChip active={albumId === null} onClick={() => selectAlbum(null)}>
              {t.gallery.all}
            </FilterChip>
            {albums.map((album) => (
              <FilterChip
                key={album.id}
                active={albumId === album.id}
                onClick={() => selectAlbum(album.id)}
              >
                {album.title}
              </FilterChip>
            ))}
          </Reveal>
        )}

        {items.length === 0 ? (
          <p className="mt-14 text-center text-ivory/60">{t.gallery.empty}</p>
        ) : (
          <motion.div layout className="mt-12 columns-2 gap-3 sm:gap-4 md:columns-3 lg:columns-4">
            <AnimatePresence mode="popLayout">
              {visible.map((item, i) => (
                <motion.button
                  layout
                  key={`${albumId ?? 'all'}-${item.id}`}
                  type="button"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, delay: (i % PAGE) * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => setOpenIndex(i)}
                  className="group relative mb-3 block w-full cursor-zoom-in break-inside-avoid overflow-hidden rounded-2xl bg-ivory/5 sm:mb-4"
                  aria-label={`${i + 1}`}
                >
                  <MediaThumb item={item} />
                  <span className="absolute inset-0 bg-gradient-to-t from-emerald-night/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  {item.kind === 'VIDEO' && (
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid size-14 place-items-center rounded-full bg-ivory/20 text-ivory ring-1 ring-ivory/40 backdrop-blur transition-transform duration-500 group-hover:scale-110">
                        <Play className="ml-0.5 size-6 fill-current" />
                      </span>
                    </span>
                  )}
                </motion.button>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {items.length > limit && (
          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className="btn btn-ghost-light"
            >
              + {items.length - limit}
            </button>
          </div>
        )}
      </div>

      <Lightbox items={items} index={openIndex} onIndex={setOpenIndex} />
    </section>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-300 ${
        active
          ? 'bg-gold text-emerald-night shadow-[0_8px_24px_-10px_rgb(201_162_75/0.8)]'
          : 'border border-ivory/15 text-ivory/75 hover:border-gold/50 hover:text-ivory'
      }`}
    >
      {children}
    </button>
  );
}

function MediaThumb({ item }: { item: SiteMedia }) {
  const ratio =
    item.width && item.height
      ? `${item.width} / ${item.height}`
      : item.kind === 'VIDEO'
        ? '16 / 9'
        : '4 / 5';
  const src = item.thumbUrl ?? (item.kind === 'IMAGE' ? item.url : null);
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      style={{ aspectRatio: ratio }}
      className="w-full object-cover transition-transform duration-[1.2s] ease-[var(--ease-luxe)] group-hover:scale-105"
    />
  ) : (
    <video
      src={`${item.url}#t=0.5`}
      preload="metadata"
      muted
      playsInline
      style={{ aspectRatio: ratio }}
      className="w-full object-cover"
    />
  );
}

function Lightbox({
  items,
  index,
  onIndex,
}: {
  items: SiteMedia[];
  index: number | null;
  onIndex: (index: number | null) => void;
}) {
  const { t } = useI18n();
  const item = index === null ? undefined : items[index];
  const close = useCallback(() => onIndex(null), [onIndex]);
  const step = useCallback(
    (delta: number) => {
      if (index === null || items.length === 0) return;
      onIndex((index + delta + items.length) % items.length);
    },
    [index, items.length, onIndex],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, step]);

  return (
    <Modal
      open={item !== undefined}
      onClose={close}
      label={t.gallery.title}
      closeLabel={t.gallery.close}
      variant="bare"
    >
      {item && index !== null && (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              drag={item.kind === 'IMAGE' ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.4}
              onDragEnd={(_, info) => {
                if (info.offset.x < -80) step(1);
                else if (info.offset.x > 80) step(-1);
              }}
              className="flex max-h-[85dvh] max-w-[92vw] items-center justify-center"
            >
              {item.kind === 'IMAGE' ? (
                <img
                  src={item.url}
                  alt=""
                  draggable={false}
                  className="max-h-[85dvh] max-w-[92vw] rounded-xl object-contain shadow-2xl select-none"
                />
              ) : (
                <video
                  src={item.url}
                  poster={item.thumbUrl ?? undefined}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[85dvh] max-w-[92vw] rounded-xl shadow-2xl"
                />
              )}
            </motion.div>
          </AnimatePresence>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={t.gallery.prev}
                className="absolute top-1/2 left-3 grid size-12 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 sm:left-6"
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={t.gallery.next}
                className="absolute top-1/2 right-3 grid size-12 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 sm:right-6"
              >
                <ChevronRight className="size-6" />
              </button>
              <p className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-ivory/10 px-4 py-1.5 text-sm font-semibold text-ivory/80 tabular-nums">
                {index + 1} / {items.length}
              </p>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
