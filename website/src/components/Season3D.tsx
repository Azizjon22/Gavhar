import { useEffect, useRef, useState } from 'react';
import type { Season } from '../lib/season';

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

/** Kuchsiz qurilma: kam yadro/xotira yoki kichik ekranli telefon. */
function isLowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  const smallTouch = window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 768;
  return cores <= 4 || memory <= 4 || smallTouch;
}

/**
 * Bosh ekrandagi 3D fasl sahnasi: qishda qor, bahorda o'rik gullari, yozda atirgul
 * gulbarglari, kuzda sariq barglar.
 * three.js alohida bo'lak bo'lib keyin yuklanadi — sahifa matni darhol chiqadi. WebGL
 * bo'lmasa yoki xato bo'lsa — hech narsa chizilmaydi (rasm va matn o'z joyida qoladi).
 */
export function Season3D({ season, className = '' }: { season: Season; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element || !webglAvailable()) return;
    let disposed = false;
    let handle: { dispose: () => void } | null = null;

    void import('../three/season-scene')
      .then(({ createSeasonScene }) => {
        if (disposed) return;
        handle = createSeasonScene(element, {
          season,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          lowPower: isLowPower(),
        });
        const canvas = element.querySelector('canvas');
        canvas?.addEventListener('webglcontextlost', () => setReady(false), { once: true });
        setReady(true);
      })
      .catch((error: unknown) => console.error(error));

    return () => {
      disposed = true;
      handle?.dispose();
    };
  }, [season]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      className={`pointer-events-none transition-opacity duration-[2s] ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
