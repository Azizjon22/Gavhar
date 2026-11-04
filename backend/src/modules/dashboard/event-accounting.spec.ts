import { Prisma } from '@prisma/client';
import type { PrismaService } from '@/infrastructure/prisma/prisma.service';
import { completedEventsLedger, eventAccounting } from './event-accounting';

const D = (n: number) => new Prisma.Decimal(n);

const baseEvent = {
  id: 'e1',
  number: 10,
  title: null,
  startAt: new Date('2026-10-01T06:00:00Z'),
  guestCount: 200,
  totalAmount: D(40_000_000),
  paidAmount: D(30_000_000),
  client: { fullName: 'Aliyev' },
};

const fakePrisma = (event: {
  findFirst?: unknown;
  findMany?: unknown;
  groupBy: unknown;
}): PrismaService =>
  ({
    event: { findFirst: event.findFirst, findMany: event.findMany },
    expense: { groupBy: event.groupBy },
  }) as unknown as PrismaService;

describe('event-accounting', () => {
  it('eventAccounting — foyda = olingan − xarajat, qarz = kelishilgan − olingan', async () => {
    const prisma = fakePrisma({
      findFirst: jest.fn().mockResolvedValue(baseEvent),
      groupBy: jest.fn().mockResolvedValue([{ eventId: 'e1', _sum: { amount: D(12_000_000) } }]),
    });
    const acc = await eventAccounting(prisma, 'e1');
    expect(acc).not.toBeNull();
    expect(acc?.name).toBe('Aliyev'); // title yo'q → mijoz ismi
    expect(acc?.collected.toString()).toBe('30000000');
    expect(acc?.expenses.toString()).toBe('12000000');
    expect(acc?.profit.toString()).toBe('18000000'); // 30M − 12M
    expect(acc?.debt.toString()).toBe('10000000'); // 40M − 30M
  });

  it('eventAccounting — ortiqcha to‘langanда qarz 0, xarajatsiz foyda = olingan', async () => {
    const prisma = fakePrisma({
      findFirst: jest.fn().mockResolvedValue({ ...baseEvent, paidAmount: D(45_000_000) }),
      groupBy: jest.fn().mockResolvedValue([]),
    });
    const acc = await eventAccounting(prisma, 'e1');
    expect(acc?.debt.toString()).toBe('0');
    expect(acc?.expenses.toString()).toBe('0');
    expect(acc?.profit.toString()).toBe('45000000');
  });

  it('eventAccounting — to‘y topilmasa null', async () => {
    const prisma = fakePrisma({
      findFirst: jest.fn().mockResolvedValue(null),
      groupBy: jest.fn(),
    });
    expect(await eventAccounting(prisma, 'x')).toBeNull();
  });

  it('completedEventsLedger — qatorlar va umumiy yig‘indi', async () => {
    const e2 = {
      ...baseEvent,
      id: 'e2',
      number: 11,
      title: 'VIP to‘y',
      totalAmount: D(20_000_000),
      paidAmount: D(20_000_000),
    };
    const prisma = fakePrisma({
      findMany: jest.fn().mockResolvedValue([baseEvent, e2]),
      groupBy: jest.fn().mockResolvedValue([
        { eventId: 'e1', _sum: { amount: D(12_000_000) } },
        { eventId: 'e2', _sum: { amount: D(5_000_000) } },
      ]),
    });
    const { rows, totals } = await completedEventsLedger(prisma);
    expect(rows).toHaveLength(2);
    expect(rows[1]?.name).toBe('VIP to‘y'); // title bor → title
    expect(totals.count).toBe(2);
    expect(totals.collected.toString()).toBe('50000000'); // 30M + 20M
    expect(totals.expenses.toString()).toBe('17000000'); // 12M + 5M
    expect(totals.profit.toString()).toBe('33000000'); // 18M + 15M
    expect(totals.debt.toString()).toBe('10000000'); // 10M + 0
  });
});
