import { toSum } from '@/lib/money';

/**
 * Paket narxi belgilangan mehmonlar soniga — brondagi mehmonlarga proporsional.
 * Backend `roundMoney` (half-up, 2 kasr) bilan mos: butun so'mda yaxlitlaymiz.
 */
export function packageAmountForGuests(
  packagePrice: string | null | undefined,
  packageGuests: number | null | undefined,
  guestCount: number,
): string | null {
  const price = toSum(packagePrice ?? undefined);
  if (!price || !packageGuests || packageGuests <= 0 || guestCount <= 0) return null;
  return String(Math.round((price * guestCount) / packageGuests));
}

/** Paket + tanlangan opsiyalar — forma «Jami» uchun. */
export function bookingTotal(
  packageAmount: string | null | undefined,
  extraPrices: string[],
): string {
  const total =
    toSum(packageAmount ?? undefined) + extraPrices.reduce((sum, price) => sum + toSum(price), 0);
  return String(total);
}
