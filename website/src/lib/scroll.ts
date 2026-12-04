import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/** Sarlavha balandligi — langar (#booking) ga borganda ostida qolmasin. */
const HEADER_OFFSET = -72;

let lenis: Lenis | null = null;
let locks = 0;

/**
 * Silliq (inersiyali) skroll. "Harakatni kamaytirish" yoqilgan bo'lsa — oddiy skroll qoladi.
 * Sensorli ekranda tabiiy skroll saqlanadi (syncTouch o'chiq).
 */
export function initSmoothScroll(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.09,
    anchors: { offset: HEADER_OFFSET },
    // Modal va mobil menyu ichida o'z skrolli ishlasin.
    prevent: (node) => node.closest('[data-lenis-prevent]') !== null,
  });
  return () => {
    lenis?.destroy();
    lenis = null;
  };
}

export function scrollToId(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  if (lenis) lenis.scrollTo(target, { offset: HEADER_OFFSET });
  else target.scrollIntoView({ behavior: 'smooth' });
}

/** Modal / menyu ochiq — sahifa qimirlamasin. Bir nechta qatlam bo'lsa ham to'g'ri sanaladi. */
export function lockScroll(): void {
  locks += 1;
  if (locks === 1) {
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
  }
}

export function unlockScroll(): void {
  locks = Math.max(0, locks - 1);
  if (locks === 0) {
    lenis?.start();
    document.documentElement.style.overflow = '';
  }
}
