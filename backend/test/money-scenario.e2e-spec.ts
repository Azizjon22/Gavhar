import { Response } from 'supertest';
import { localDate } from '../src/common/utils/app-date.util';
import { ActiveSuperAdmin, Authenticated, TestApp } from './utils/test-app';

const DAY = 86_400_000;
const TZ = 'Asia/Tashkent';
const day = (days = 0): string => localDate(new Date(Date.now() + days * DAY), TZ);
const slot = (days: number, hour: number) => {
  const start = new Date(`${day(days)}T${String(hour).padStart(2, '0')}:00:00+05:00`);
  return {
    startAt: start.toISOString(),
    endAt: new Date(start.getTime() + 3_600_000).toISOString(),
  };
};

/**
 * Bo'sh bazadan boshlab bir kunlik to'liq hisob: bron, opsiya, to'lov, qaytarish,
 * bekor qilish, xarajat, ombor va bozorlik. Har bir raqam qo'lda hisoblangan va
 * Moliya, to'y hisobi, arxiv va Bosh sahifa bir-biriga tiyinigacha mos kelishi kerak.
 */
describe('Hisob-kitob 0 dan (e2e)', () => {
  let t: TestApp;
  let admin: ActiveSuperAdmin;
  let cook: Authenticated;

  beforeAll(async () => {
    t = await TestApp.create();
    await t.reset();
    admin = await t.activateSuperAdmin();
    await t.clearRateLimits();
    cook = await t.createActiveUser(admin, {
      email: 'oshpaz@gavhar.test',
      fullName: 'Oshpaz Ali',
      roleId: await t.roleId('COOK'),
    });
    await t.clearRateLimits();
  });

  afterAll(async () => {
    await t.close();
  });

  const as = (user: Authenticated) => ({
    get: (path: string) => user.agent.get(`/api/v1${path}`).set(user.auth),
    post: (path: string, body: object = {}) =>
      user.agent.post(`/api/v1${path}`).set(user.auth).send(body),
    patch: (path: string, body: object = {}) =>
      user.agent.patch(`/api/v1${path}`).set(user.auth).send(body),
    del: (path: string) => user.agent.delete(`/api/v1${path}`).set(user.auth),
  });
  const data = async (req: PromiseLike<Response>) => (await req).body.data;
  const pay = (eventId: string, amount: string, kind = 'PAYMENT', method = 'CASH') =>
    as(admin).post(`/events/${eventId}/payments`, { kind, method, amount });
  const today = () => data(as(admin).get(`/finance/summary?from=${day()}&to=${day()}`).expect(200));

  it('to‘ydan bozorlikkacha hamma raqam bir-biriga mos keladi', async () => {
    const clientId = (
      await data(as(admin).post('/clients', { fullName: 'Karimov Anvar', phone: '+998901234567' }))
    ).id;
    const hallId = (await data(as(admin).post('/halls', { name: 'Oltin zal', capacity: 400 }))).id;
    const categoryId = (
      await data(as(admin).post('/finance/categories', { name: 'Ish haqi' }).expect(201))
    ).id;
    const createPackage = async (name: string, price: string) =>
      (
        await data(
          as(admin)
            .post('/menu/packages', {
              name,
              price,
              guestCount: 300,
              packageType: 'FULL',
              sections: [],
            })
            .expect(201),
        )
      ).id as string;
    const standard = await createPackage('Standart', '60000000');
    const uneven = await createPackage('Uchga bo‘linmaydi', '100000000');
    const book = async (body: object) =>
      data(
        as(admin)
          .post('/events', { clientId, hallId, type: 'WEDDING', ...body })
          .expect(201),
      );

    // Hech narsa yo'q — hamma nol.
    expect((await today()).totals).toMatchObject({
      income: '0.00',
      expenses: '0.00',
      profit: '0.00',
      accrued: '0.00',
      debt: '0.00',
      eventsCount: 0,
    });

    // A: qo'lda kiritilgan summa + ikki opsiya = 58 000 000 + 2 000 000 + 500 000.
    const a = await book({
      ...slot(0, 8),
      menuPackageId: standard,
      guestCount: 300,
      packageAmount: '58000000',
      extras: [
        { name: 'Tort', price: '2000000' },
        { name: 'Karnay-surnay', price: '500000' },
      ],
    });
    expect(a).toMatchObject({
      status: 'REQUEST',
      packageAmount: '58000000.00',
      extrasAmount: '2500000.00',
      totalAmount: '60500000.00',
      paidAmount: '0.00',
      debt: '60500000.00',
    });

    // 10 mln + 20 mln − 1 mln qaytarildi = 29 mln; bron hali tasdiqlanmagan.
    await pay(a.id, '10000000').expect(201);
    await pay(a.id, '20000000', 'PAYMENT', 'CARD').expect(201);
    const refunded = await data(pay(a.id, '1000000', 'REFUND').expect(201));
    expect(refunded).toMatchObject({
      status: 'REQUEST',
      paidAmount: '29000000.00',
      debt: '31500000.00',
    });

    // Qarzdan ko'p to'lab bo'lmaydi; aynan qarz to'lansa bron o'zi tasdiqlanadi.
    const over = await pay(a.id, '31500001').expect(409);
    expect(over.body.error.code).toBe('PAYMENT_EXCEEDS_DEBT');
    expect(await data(pay(a.id, '31500000').expect(201))).toMatchObject({
      status: 'CONFIRMED',
      paidAmount: '60500000.00',
      debt: '0.00',
    });
    const full = await pay(a.id, '1').expect(409);
    expect(full.body.error.code).toBe('EVENT_FULLY_PAID');

    // Jami olingan puldan kam bo'lishi mumkin emas (opsiya olib tashlansa ham).
    const below = await as(admin).patch(`/events/${a.id}`, { extras: [] }).expect(409);
    expect(below.body.error).toMatchObject({
      code: 'TOTAL_BELOW_PAID',
      details: { paidAmount: '60500000.00', totalAmount: '58000000.00' },
    });

    // B: 100 000 000 ÷ 300 × 100 = 33 333 333,33 → butun so'mga yaxlitlanadi, aks holda
    // to'lov maydoni (faqat butun so'm) qarzni hech qachon yopa olmaydi.
    const b = await book({ ...slot(0, 10), menuPackageId: uneven, guestCount: 100 });
    expect(b).toMatchObject({ packageAmount: '33333333.00', totalAmount: '33333333.00' });
    await pay(b.id, '13333333').expect(201);

    // C: 30 mln, 5 mln zaklad, bekor qilindi, 2 mln qaytarildi — 3 mln qoladi.
    const c = await book({ ...slot(0, 12), menuPackageId: standard, guestCount: 150 });
    expect(c.totalAmount).toBe('30000000.00');
    await pay(c.id, '5000000').expect(201);
    await as(admin).post(`/events/${c.id}/cancel`, { reason: 'Mijoz rad etdi' }).expect(200);
    const cancelledPay = await pay(c.id, '1').expect(409);
    expect(cancelledPay.body.error.code).toBe('EVENT_CANCELLED');
    await pay(c.id, '2000000', 'REFUND').expect(201);

    // D: kelajakdagi to'y — zaklad va xarajati hali hisobga kirmaydi.
    const d = await book({
      ...slot(100, 10),
      menuPackageId: standard,
      guestCount: 300,
    });
    await pay(d.id, '10000000').expect(201);

    // Umumiy xarajat, A to'yi xarajati va D to'yining kelajakdagi xarajati.
    await as(admin)
      .post('/finance/expenses', { categoryId, amount: '1500000.50', date: day() })
      .expect(201);
    await as(admin)
      .post('/finance/expenses', { categoryId, amount: '4000000', eventId: a.id })
      .expect(201);
    await as(admin)
      .post('/finance/expenses', { categoryId, amount: '700000', eventId: d.id })
      .expect(201);

    // Ombor: 10 kg × 12 000 → 3 kg to'yga olindi = 36 000, xarajatga yozildi.
    const rice = await data(
      as(admin)
        .post('/warehouse/items', {
          section: 'FOOD',
          name: 'Guruch',
          unit: 'KG',
          initialQuantity: '10',
          initialCost: '120000',
        })
        .expect(201),
    );
    const usage = await data(
      as(cook)
        .post('/warehouse/usages', {
          eventId: a.id,
          items: [{ itemId: rice.id, quantity: '3' }],
        })
        .expect(201),
    );
    await as(admin).post(`/finance/events/${a.id}/stock-expense`).expect(200);

    // Bozorlik: tasdiqlanguncha foydadan ayirilmaydi; bir qator olinmadi.
    const list = await data(
      as(cook)
        .post(`/shopping/events/${a.id}/lists`, {
          items: [
            { name: 'Kartoshka', unit: 'KG', quantity: '40' },
            { name: 'Bodring', unit: 'KG', quantity: '10' },
          ],
        })
        .expect(201),
    );
    await as(admin).post(`/shopping/lists/${list.id}/approve`).expect(200);
    const [potato, cucumber] = list.items as { id: string; name: string }[];
    await as(admin)
      .post(`/shopping/lists/${list.id}/items/${potato?.id}/purchase`, { price: '347500.50' })
      .expect(200);
    await as(admin).post(`/shopping/lists/${list.id}/items/${cucumber?.id}/skip`).expect(200);
    const pending = await today();
    expect(pending.pendingShopping).toEqual({ count: 1, total: '347500.50' });
    expect(pending.totals.expenses).toBe('5536000.50');

    await as(admin).post(`/shopping/lists/${list.id}/confirm`).expect(200);

    // Tushum: A 60 500 000 + B 13 333 333 + C qoldig'i 3 000 000 = 76 833 333.
    // Xarajat: 1 500 000,50 + 4 000 000 + 36 000 + 347 500,50 = 5 883 501,00.
    const summary = await today();
    expect(summary.totals).toEqual({
      income: '76833333.00',
      eventsIncome: '73833333.00',
      retainedDeposits: '3000000.00',
      expenses: '5883501.00',
      profit: '70949832.00',
      accrued: '93833333.00',
      debt: '20000000.00',
      eventsCount: 2,
      guestsCount: 400,
    });
    expect(summary.pendingShopping).toEqual({ count: 0, total: '0.00' });
    expect(summary.upcoming).toMatchObject({
      count: 1,
      total: '60000000.00',
      paid: '10000000.00',
    });
    expect(summary.series).toEqual([
      { key: day(), income: '76833333.00', expense: '5883501.00', profit: '70949832.00' },
    ]);
    const byCategory = summary.expensesByCategory.reduce(
      (sum: number, row: { amount: string }) => sum + Number(row.amount),
      0,
    );
    expect(byCategory).toBeCloseTo(5883501, 2);

    // To'y hisobi: A = 60 500 000 − (4 000 000 + 36 000 + 347 500,50).
    expect(await data(as(admin).get(`/finance/events/${a.id}`).expect(200))).toMatchObject({
      totalAmount: '60500000.00',
      paidAmount: '60500000.00',
      expensesTotal: '4383500.50',
      netProfit: '56116499.50',
      stock: { cost: '36000.00', recordedAmount: '36000.00' },
    });
    expect(summary.events.find((event: { id: string }) => event.id === a.id)).toMatchObject({
      expenses: '4383500.50',
      netProfit: '56116499.50',
      debt: '0.00',
    });
    expect(summary.events.find((event: { id: string }) => event.id === b.id)).toMatchObject({
      debt: '20000000.00',
      netProfit: '13333333.00',
    });

    // Bekor qilingan to'y sonlarga kirmaydi, qolgan zakladi esa Bosh sahifada ham pul.
    const overview = await data(as(admin).get('/dashboard/overview').expect(200));
    expect(overview.monthlyFinancials).toMatchObject({
      eventCount: 2,
      totalExpected: '93833333.00',
      totalCollected: '76833333.00',
      totalOutstanding: '20000000.00',
      totalExpenses: '5883501.00',
      netProfit: '70949832.00',
    });

    // Ortiqcha to'langan eski yozuv boshqa to'yning qarzini yashirmaydi.
    await t.prisma.event.update({ where: { id: a.id }, data: { paidAmount: '61500000' } });
    const after = await data(as(admin).get('/dashboard/overview').expect(200));
    expect(after.monthlyFinancials.totalOutstanding).toBe('20000000.00');
    await t.prisma.event.update({ where: { id: a.id }, data: { paidAmount: '60500000' } });

    // Mahsulot omborga qaytdi: yozilgan 36 000 xarajat foydadan ayirilishi to'xtaydi.
    await as(cook).del(`/warehouse/usages/${usage.id}`).expect(204);
    await as(admin).post(`/finance/events/${a.id}/stock-expense`).expect(200);
    expect((await today()).totals).toMatchObject({
      expenses: '5847501.00',
      profit: '70985832.00',
    });

    // To'lovni bekor qilish hamma joyda qaytadi: B qarzi yana to'liq.
    const payments = (await data(as(admin).get(`/events/${b.id}`))).payments as { id: string }[];
    await as(admin).del(`/events/${b.id}/payments/${payments[0]?.id}`).expect(200);
    expect((await today()).totals).toMatchObject({
      eventsIncome: '60500000.00',
      debt: '33333333.00',
    });
  });
});
