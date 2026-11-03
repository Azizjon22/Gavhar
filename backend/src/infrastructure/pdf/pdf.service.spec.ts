import { Prisma } from '@prisma/client';
import type { EventDetail } from '@/modules/events/events.service';
import { buildContract, buildReceipt } from '@/modules/events/pdf/event-documents';
import { buildShoppingList } from '@/modules/shopping/pdf/shopping-list.pdf';
import type { ShoppingListRecord } from '@/modules/shopping/shopping.service';
import { PdfService } from './pdf.service';

const D = (n: number) => new Prisma.Decimal(n);
const now = new Date('2026-10-08T13:00:00.000Z');

const event = {
  number: 1,
  title: 'Test',
  type: 'NIKOH',
  client: { fullName: 'Test Mijoz', phone: '+998901234567' },
  hall: { name: 'Asosiy zal' },
  startAt: now,
  endAt: now,
  createdAt: now,
  guestCount: 200,
  menuPackageName: 'Standart',
  packageAmount: D(32_000_000),
  totalAmount: D(32_000_000),
  paidAmount: D(10_000_000),
  extras: [],
  payments: [
    {
      id: 'pay-1',
      paidAt: now,
      kind: 'PAYMENT',
      method: 'CASH',
      amount: D(10_000_000),
      note: null,
    },
  ],
  note: null,
} as unknown as EventDetail;

const payment = event.payments[0]!;

const shoppingList = {
  id: 'list-1',
  status: 'CONFIRMED',
  createdAt: now,
  createdByName: 'Oshpaz',
  purchasedByName: 'Admin',
  note: null,
  event: null,
  items: [
    {
      id: 'i1',
      name: 'Guruch',
      note: null,
      quantity: D(2),
      unit: 'KG',
      price: D(5000),
      skipped: false,
      requestedQuantity: null,
    },
    {
      id: 'i2',
      name: 'Non',
      note: null,
      quantity: D(10),
      unit: 'PIECE',
      price: D(60000),
      skipped: false,
      requestedQuantity: null,
    },
  ],
} as unknown as ShoppingListRecord;

describe('PdfService', () => {
  const pdf = new PdfService();

  it('bitta hujjatni muvaffaqiyatli PDF qiladi', async () => {
    const buffer = await pdf.render(buildContract(event, 'uz'));
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
    // Haqiqiy PDF fayl sarlavhasi
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  // Regressiya: pdfmake content-node obyektlarini render paytida o'zgartiradi.
  // Hujjatlar ulashilgan `rule` obyektini qayta ishlatganda uning balandligi
  // to'planib, ~9-renderdan keyin barcha PDF chiqishi buzilardi (otherArray.forEach).
  // Har hujjat ko'p marta ketma-ket chiqarilib, hech biri buzilmasligini tekshiramiz.
  it('ko‘p marta ketma-ket chiqarilганда ham barcha PDF hosil bo‘ladi', async () => {
    const definitions = [
      () => buildContract(event, 'uz'),
      () => buildReceipt(event, payment, 'ru'),
      () => buildShoppingList(shoppingList, 'uz'),
    ];
    for (let round = 0; round < 6; round++) {
      for (const make of definitions) {
        const buffer = await pdf.render(make());
        expect(buffer.length).toBeGreaterThan(1000);
      }
    }
  }, 30_000);
});
