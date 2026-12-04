import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { lockScroll, unlockScroll } from '../lib/scroll';

/** Oddiy modal: Esc / fon bosilsa yopiladi, ochiqligida sahifa aylanmaydi, fokus ichkarida. */
export function Modal({
  open,
  onClose,
  label,
  closeLabel,
  children,
  variant = 'sheet',
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  closeLabel: string;
  children: ReactNode;
  /** sheet — oq karta; bare — to'liq ekran qora fon (lightbox). */
  variant?: 'sheet' | 'bare';
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    lockScroll();
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockScroll();
      previous?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6 ${
            variant === 'bare'
              ? 'bg-emerald-night/95 backdrop-blur-md'
              : 'bg-emerald-night/60 backdrop-blur-sm'
          }`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            data-lenis-prevent
            onClick={(event) => event.stopPropagation()}
            initial={{ opacity: 0, y: 40, scale: variant === 'bare' ? 0.96 : 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={
              variant === 'bare'
                ? 'relative flex h-full w-full items-center justify-center outline-none'
                : 'relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] bg-ivory shadow-2xl outline-none sm:rounded-[2rem]'
            }
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className={`absolute top-4 right-4 z-10 grid size-11 cursor-pointer place-items-center rounded-full transition-colors ${
                variant === 'bare'
                  ? 'bg-ivory/10 text-ivory hover:bg-ivory/20'
                  : 'bg-ivory/90 text-ink shadow hover:bg-white'
              }`}
            >
              <X className="size-5" />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
