import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/app/router/paths';
import { telegramApi } from '@/features/telegram/api/telegram.api';
import { useAuthStore } from '@/stores/auth.store';
import { useLocaleStore } from '@/stores/locale.store';
import { type TelegramWebApp, initMiniApp, isMiniAppSession } from '../lib/web-app';

/** Bu sahifalarda orqaga qaytadigan joy yo'q — Telegram tugmasi ilovani yopadi. */
const ROOT_PATHS = new Set<string>([
  ROUTES.home,
  ROUTES.telegramApp,
  ROUTES.events,
  ROUTES.shopping,
  ROUTES.kitchen,
]);

/** CSS rangini Telegram qabul qiladigan #rrggbb ko'rinishiga keltiradi. */
function toHex(color: string): string | null {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return null;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const pixel = context.getImageData(0, 0, 1, 1).data;
  return `#${[pixel[0], pixel[1], pixel[2]]
    .map((value) => (value ?? 0).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * Har sahifada ishlaydi: tanlangan tilni serverga bildiradi (bot shu tilda yozadi) va
 * Telegram ichida bo'lsa — "Orqaga" tugmasi va sarlavha rangini ilovaga ulaydi.
 */
export function AppBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const status = useAuthStore((state) => state.status);
  const language = useLocaleStore((state) => state.language);
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);

  useEffect(() => {
    if (status !== 'authenticated') return;
    void telegramApi.setLanguage(language).catch(() => undefined);
  }, [status, language]);

  useEffect(() => {
    if (location.pathname !== ROUTES.telegramApp && !isMiniAppSession()) return;
    void initMiniApp().then(setWebApp);
  }, [location.pathname]);

  useEffect(() => {
    if (!webApp) return;
    const color = toHex(getComputedStyle(document.body).backgroundColor);
    if (color) {
      webApp.setHeaderColor?.(color);
      webApp.setBackgroundColor?.(color);
    }
    const back = webApp.BackButton;
    if (!back) return;
    if (ROOT_PATHS.has(location.pathname)) {
      back.hide();
      return;
    }
    const goBack = () => navigate(-1);
    back.onClick(goBack);
    back.show();
    return () => back.offClick(goBack);
  }, [webApp, location.pathname, navigate]);

  return null;
}
