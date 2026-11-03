import { env } from '@/lib/env';

/** Brauzer «shovqini» — haqiqiy crash emas, yuborilmaydi. */
const IGNORE = [/ResizeObserver loop/i, /^Script error\.?$/i, /Non-Error promise rejection/i];

const recent = new Map<string, number>();
const THROTTLE_MS = 10_000;

function shouldSend(message: string): boolean {
  if (!message) return false;
  if (IGNORE.some((re) => re.test(message))) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  const now = Date.now();
  const previous = recent.get(message);
  if (previous !== undefined && now - previous < THROTTLE_MS) return false;
  recent.set(message, now);
  if (recent.size > 50) recent.clear();
  return true;
}

/** Frontend crash'ini backendга yuboradi (u yerдан xato-xabarchi botга boradi). Jim, fire-and-forget. */
export function reportClientError(message: string, stack?: string): void {
  if (!shouldSend(message)) return;
  try {
    void fetch(`${env.apiUrl}/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: message.slice(0, 500),
        stack: stack?.slice(0, 4000),
        url: window.location.href,
        userAgent: navigator.userAgent,
      }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Report qilishning o'zi yiqilса — jim qolamiz (cheksiz tsikl bo'lmasin).
  }
}

interface ErrorLike {
  message?: string;
  stack?: string;
  isAxiosError?: boolean;
}

function asError(value: unknown): ErrorLike | undefined {
  return typeof value === 'object' && value !== null ? value : undefined;
}

function describe(value: unknown): string {
  const err = asError(value);
  if (typeof err?.message === 'string') return err.message;
  if (typeof value === 'string') return value;
  return 'Noma’lum xato';
}

/** Global JS xatolar va ushlanmagan promise'larni tutib, backendга yuboradi. */
export function installGlobalErrorReporting(): void {
  window.addEventListener('error', (event) => {
    const err = asError(event.error);
    // Rasm/skript yuklanmasligi JS crash emas — o'tkazib yuboramiz.
    if (!err && !event.message) return;
    reportClientError(event.message || err?.message || 'Noma’lum xato', err?.stack);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = asError(event.reason);
    // Axios/tarmoq xatolari backendда allaqachon ushlanadi — ikki marta yubormaymiz.
    if (reason?.isAxiosError === true) return;
    reportClientError(describe(event.reason), reason?.stack);
  });
}
