import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type TouchEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface LightboxItem {
  id: string;
  kind: 'IMAGE' | 'VIDEO';
  url: string;
  thumbUrl: string | null;
  mimeType?: string;
  /** Rasm ostida ko'rsatiladigan izoh (masalan taom nomi). */
  caption?: string;
}

interface LightboxProps {
  items: LightboxItem[];
  /** Ochiq elementning indeksi; `null` — yopiq. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  title: string;
}

const navButton =
  'absolute top-1/2 z-10 flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors outline-none hover:bg-white/20 focus-visible:ring-[3px] focus-visible:ring-gold/60';

/** Shuncha piksel surilsa — keyingi/oldingi elementga o'tiladi. */
const SWIPE_DISTANCE = 60;
/** Tez "chertish" (px/ms) — masofa qisqa bo'lsa ham o'tiladi. */
const FLICK_SPEED = 0.5;
/** Video pastidagi boshqaruv paneli: u yerdan boshlangan surish videoni almashtirmaydi. */
const VIDEO_CONTROLS_HEIGHT = 72;

interface Swipe {
  x: number;
  y: number;
  time: number;
  dx: number;
  /** Harakat yo'nalishi birinchi bir necha pikselda aniqlanadi. */
  axis: 'x' | 'y' | null;
}

/**
 * To'liq ekranli ko'rish: rasm va video, klaviatura (← →, Esc) va telefonda barmoq
 * bilan surish orqali boshqariladi.
 */
export function Lightbox({ items, index, onIndexChange, title }: LightboxProps) {
  const { t } = useTranslation();
  const item = index === null ? undefined : items[index];
  const hasMany = items.length > 1;
  const swipe = useRef<Swipe | null>(null);
  const [dragX, setDragX] = useState(0);

  const go = (step: 1 | -1) => {
    if (index !== null) onIndexChange((index + step + items.length) % items.length);
  };

  const onTouchStart = (event: TouchEvent) => {
    const point = event.touches[0];
    swipe.current = null;
    if (!hasMany || event.touches.length !== 1 || !point) return;
    if (event.target instanceof HTMLVideoElement) {
      const rect = event.target.getBoundingClientRect();
      if (point.clientY > rect.bottom - VIDEO_CONTROLS_HEIGHT) return;
    }
    swipe.current = { x: point.clientX, y: point.clientY, time: Date.now(), dx: 0, axis: null };
  };

  const onTouchMove = (event: TouchEvent) => {
    const state = swipe.current;
    const point = event.touches[0];
    if (!state || !point) return;
    // Ikki barmoq — kattalashtirish, surish emas.
    if (event.touches.length !== 1) {
      swipe.current = null;
      setDragX(0);
      return;
    }
    const dx = point.clientX - state.x;
    const dy = point.clientY - state.y;
    if (state.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      state.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (state.axis === 'x') {
      state.dx = dx;
      setDragX(dx);
    }
  };

  const onTouchEnd = () => {
    const state = swipe.current;
    swipe.current = null;
    setDragX(0);
    if (state?.axis !== 'x') return;
    const distance = Math.abs(state.dx);
    const speed = distance / Math.max(1, Date.now() - state.time);
    if (distance > SWIPE_DISTANCE || (speed > FLICK_SPEED && distance > 20)) {
      go(state.dx < 0 ? 1 : -1);
    }
  };

  // Barmoqqa ergashadi; qo'yib yuborilganda joyiga silliq qaytadi.
  const dragStyle = {
    transform: dragX ? `translateX(${dragX}px)` : undefined,
    opacity: dragX ? Math.max(0.4, 1 - Math.abs(dragX) / 500) : undefined,
    transition: dragX ? 'none' : 'transform 200ms ease-out, opacity 200ms ease-out',
  };

  useEffect(() => {
    if (index === null || !hasMany) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') onIndexChange((index + 1) % items.length);
      if (event.key === 'ArrowLeft') onIndexChange((index - 1 + items.length) % items.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, hasMany, items.length, onIndexChange]);

  return (
    <DialogPrimitive.Root
      open={item !== undefined}
      onOpenChange={(open) => !open && onIndexChange(null)}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/92 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          className="fixed inset-0 z-[80] flex touch-pan-y touch-pinch-zoom items-center justify-center p-4 outline-none select-none sm:p-12"
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {item &&
            (item.kind === 'VIDEO' ? (
              <video
                key={item.id}
                src={item.url}
                poster={item.thumbUrl ?? undefined}
                controls
                autoPlay
                playsInline
                style={dragStyle}
                className="max-h-full max-w-full rounded-lg bg-black"
              />
            ) : (
              <img
                key={item.id}
                src={item.url}
                alt={item.caption ?? title}
                draggable={false}
                style={dragStyle}
                className="max-h-full max-w-full rounded-lg object-contain animate-in fade-in-0 zoom-in-95"
              />
            ))}
          {item?.caption && (
            <p className="pointer-events-none absolute inset-x-0 top-5 mx-auto w-fit max-w-[70%] truncate rounded-full bg-black/55 px-5 py-2 font-display text-xl font-semibold text-white backdrop-blur">
              {item.caption}
            </p>
          )}

          {index !== null && hasMany && (
            <>
              <button
                type="button"
                aria-label={t('common.pagination.prev')}
                onClick={() => go(-1)}
                className={`${navButton} left-3 sm:left-6`}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                aria-label={t('common.pagination.next')}
                onClick={() => go(1)}
                className={`${navButton} right-3 sm:right-6`}
              >
                <ChevronRight className="size-6" />
              </button>
              <p className="tabular absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                {index + 1} / {items.length}
              </p>
            </>
          )}
          <DialogPrimitive.Close
            aria-label={t('common.close')}
            className="absolute top-4 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors outline-none hover:bg-white/20 focus-visible:ring-[3px] focus-visible:ring-gold/60"
          >
            <X className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
