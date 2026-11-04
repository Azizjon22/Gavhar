import { Prisma } from '@prisma/client';
import type { EventAccounting, LedgerTotals } from '@/modules/dashboard/event-accounting';
import { buildEventArchive } from '@/modules/events/pdf/event-archive.pdf';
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

const archiveRows: EventAccounting[] = [
  {
    id: 'e1',
    number: 12,
    name: 'Karimov',
    startAt: now,
    guestCount: 250,
    agreed: D(50_000_000),
    collected: D(42_000_000),
    debt: D(8_000_000),
    expenses: D(28_500_000),
    profit: D(13_500_000),
  },
  {
    id: 'e2',
    number: 13,
    name: 'Alisher',
    startAt: now,
    guestCount: 180,
    agreed: D(30_000_000),
    collected: D(30_000_000),
    debt: D(0),
    expenses: D(18_000_000),
    profit: D(12_000_000),
  },
];
const archiveTotals: LedgerTotals = {
  count: 2,
  agreed: D(80_000_000),
  collected: D(72_000_000),
  debt: D(8_000_000),
  expenses: D(46_500_000),
  profit: D(25_500_000),
};
const archive = { rows: archiveRows, totals: archiveTotals, generatedAt: '08.10.2026 13:00' };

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
  it('to‘ylar arxivi PDF — jadval va bo‘sh holat', async () => {
    const buffer = await pdf.render(buildEventArchive(archive, 'uz'));
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);

    const empty = await pdf.render(
      buildEventArchive(
        { rows: [], totals: { ...archiveTotals, count: 0 }, generatedAt: '-' },
        'ru',
      ),
    );
    expect(empty.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('ko‘p marta ketma-ket chiqarilганда ham barcha PDF hosil bo‘ladi', async () => {
    const definitions = [
      () => buildContract(event, 'uz'),
      () => buildReceipt(event, payment, 'ru'),
      () => buildShoppingList(shoppingList, 'uz'),
      () => buildEventArchive(archive, 'uz'),
    ];
    for (let round = 0; round < 6; round++) {
      for (const make of definitions) {
        const buffer = await pdf.render(make());
        expect(buffer.length).toBeGreaterThan(1000);
      }
    }
  }, 30_000);
});
