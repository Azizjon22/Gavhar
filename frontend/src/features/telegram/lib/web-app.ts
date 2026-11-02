export interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: { user?: { language_code?: string } };
  ready: () => void;
  expand: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';
/** Sahifa Telegram ichida yangilansa ham Mini App ekani esda qoladi. */
const SESSION_FLAG = 'gavhar-mini-app';

function loadSdk(): Promise<TelegramWebApp | null> {
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => resolve(null);
    document.head.append(script);
  });
}

export function isMiniAppSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_FLAG) === '1';
  } catch {
    return false;
  }
}

let started: Promise<TelegramWebApp | null> | null = null;

/** Telegram kutubxonasini bir marta yuklaydi; Telegram'dan tashqarida `null` qaytaradi. */
export function initMiniApp(): Promise<TelegramWebApp | null> {
  started ??= loadSdk().then((webApp) => {
    if (!webApp?.initData) return null;
    try {
      sessionStorage.setItem(SESSION_FLAG, '1');
    } catch {
      // Saqlab bo'lmasa ham ilova ishlayveradi.
    }
    webApp.ready();
    webApp.expand();
    // Ro'yxatni pastga surganda ilova yopilib ketmasin.
    webApp.disableVerticalSwipes?.();
    return webApp;
  });
  return started;
}
