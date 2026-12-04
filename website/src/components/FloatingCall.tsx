import { AnimatePresence, motion } from 'framer-motion';
import { Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

/** Telefonda bosh ekrandan o'tgach paydo bo'ladigan "Qo'ng'iroq" tugmasi. */
export function FloatingCall({ phone }: { phone: string | undefined }) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!phone) return null;
  return (
    <AnimatePresence>
      {visible && (
        <motion.a
          href={`tel:${phone}`}
          aria-label={t.cta.call}
          initial={{ opacity: 0, scale: 0.6, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 20 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-gold text-emerald-night shadow-[0_15px_40px_-10px_rgb(201_162_75/0.9)] md:hidden"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-gold/40 [animation-duration:2.4s]" />
          <Phone className="relative size-6" />
        </motion.a>
      )}
    </AnimatePresence>
  );
}
