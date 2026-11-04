import { EventStatus, Prisma } from '@prisma/client';
import { ZERO } from '@/common/utils/money.util';
import { PrismaService } from '@/infrastructure/prisma/prisma.service';

/** Bitta to'yning yakuniy hisob-kitobi. Xarajat — faqat shu to'yga biriktirilgani. */
export interface EventAccounting {
  id: string;
  number: number;
  name: string;
  startAt: Date;
  guestCount: number;
  /** Kelishilgan summa (totalAmount). */
  agreed: Prisma.Decimal;
  /** Haqiqatda olingan pul (paidAmount, qaytarilganlar chegirilgan). */
  collected: Prisma.Decimal;
  /** Qolgan qarz (manfiy bo'lmaydi). */
  debt: Prisma.Decimal;
  /** Shu to'yga yozilgan xarajatlar yig'indisi. */
  expenses: Prisma.Decimal;
  /** Qolgan (foyda) = olingan − xarajat. */
  profit: Prisma.Decimal;
}

const EVENT_SELECT = {
  id: true,
  number: true,
  title: true,
  startAt: true,
  guestCount: true,
  totalAmount: true,
  paidAmount: true,
  client: { select: { fullName: true } },
} satisfies Prisma.EventSelect;

type EventRow = Prisma.EventGetPayload<{ select: typeof EVENT_SELECT }>;

/** Berilgan to'ylarга biriktirilgan xarajatlar yig'indisi (bitta so'rovда). */
async function expenseSums(
  prisma: PrismaService,
  eventIds: string[],
): Promise<Map<string, Prisma.Decimal>> {
  if (eventIds.length === 0) return new Map();
  const groups = await prisma.expense.groupBy({
    by: ['eventId'],
    where: { deletedAt: null, eventId: { in: eventIds } },
    _sum: { amount: true },
  });
  const map = new Map<string, Prisma.Decimal>();
  for (const group of groups) {
    if (group.eventId) map.set(group.eventId, group._sum.amount ?? ZERO);
  }
  return map;
}

function toAccounting(event: EventRow, spent: Prisma.Decimal): EventAccounting {
  const debt = event.totalAmount.sub(event.paidAmount);
  return {
    id: event.id,
    number: event.number,
    name: event.title ?? event.client.fullName,
    startAt: event.startAt,
    guestCount: event.guestCount,
    agreed: event.totalAmount,
    collected: event.paidAmount,
    debt: debt.gt(ZERO) ? debt : ZERO,
    expenses: spent,
    profit: event.paidAmount.sub(spent),
  };
}

/** Bitta to'yning hisob-kitobi (o'chirilgan bo'lsa — null). */
export async function eventAccounting(
  prisma: PrismaService,
  eventId: string,
): Promise<EventAccounting | null> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: EVENT_SELECT,
  });
  if (!event) return null;
  const sums = await expenseSums(prisma, [eventId]);
  return toAccounting(event, sums.get(eventId) ?? ZERO);
}

export interface LedgerTotals {
  count: number;
  agreed: Prisma.Decimal;
  collected: Prisma.Decimal;
  debt: Prisma.Decimal;
  expenses: Prisma.Decimal;
  profit: Prisma.Decimal;
}

/**
 * Yakunlangan barcha to'ylar — eng yangisidan eskisiga — va umumiy yig'indi.
 * Telegram arxivi (/arxiv) va arxiv PDF uchun.
 */
export async function completedEventsLedger(
  prisma: PrismaService,
): Promise<{ rows: EventAccounting[]; totals: LedgerTotals }> {
  const events = await prisma.event.findMany({
    where: { deletedAt: null, status: EventStatus.COMPLETED },
    select: EVENT_SELECT,
    orderBy: { startAt: 'desc' },
  });
  const sums = await expenseSums(
    prisma,
    events.map((event) => event.id),
  );
  const rows = events.map((event) => toAccounting(event, sums.get(event.id) ?? ZERO));
  const totals = rows.reduce<LedgerTotals>(
    (acc, row) => ({
      count: acc.count + 1,
      agreed: acc.agreed.add(row.agreed),
      collected: acc.collected.add(row.collected),
      debt: acc.debt.add(row.debt),
      expenses: acc.expenses.add(row.expenses),
      profit: acc.profit.add(row.profit),
    }),
    { count: 0, agreed: ZERO, collected: ZERO, debt: ZERO, expenses: ZERO, profit: ZERO },
  );
  return { rows, totals };
}
