import { describe, expect, it } from 'vitest';
import { bookingTotal, packageAmountForGuests } from './event-totals';

describe('packageAmountForGuests', () => {
  it('VIP 100 kishi / 28M → 250 mehmon = 70M', () => {
    expect(packageAmountForGuests('28000000', 100, 250)).toBe('70000000');
  });

  it('paket mehmonlari bilan bir xil bo‘lsa — paket narxi', () => {
    expect(packageAmountForGuests('69000000.00', 300, 300)).toBe('69000000');
  });
});

describe('bookingTotal', () => {
  it('paket va opsiyalar yig‘indisini hisoblaydi', () => {
    expect(bookingTotal('69000000', ['1500000', '500000'])).toBe('71000000');
    expect(bookingTotal('40000000.00', [])).toBe('40000000');
    expect(bookingTotal(null, ['1000'])).toBe('1000');
  });
});
