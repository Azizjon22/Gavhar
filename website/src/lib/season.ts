export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

const SEASONS: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'];

/**
 * Hozirgi fasl — to'yxona vaqti (Toshkent) bo'yicha: dekabr–fevral qish, mart–may bahor,
 * iyun–avgust yoz, sentabr–noyabr kuz. Sinab ko'rish uchun: `?season=spring`.
 */
export function currentSeason(now = new Date()): Season {
  const forced = new URLSearchParams(window.location.search).get('season');
  if (forced && (SEASONS as readonly string[]).includes(forced)) return forced as Season;
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tashkent', month: 'numeric' }).format(now),
  );
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}
