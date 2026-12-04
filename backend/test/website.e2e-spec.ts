import sharp from 'sharp';
import { Prisma } from '@prisma/client';
import { DEFAULT_WEBSITE_CONTENT } from '@/modules/website/website.content';
import { ActiveSuperAdmin, TestApp } from './utils/test-app';

const png = () =>
  sharp({ create: { width: 1200, height: 800, channels: 3, background: '#0f4c3a' } })
    .png()
    .toBuffer();

describe('Veb-sayt (e2e)', () => {
  let t: TestApp;
  let admin: ActiveSuperAdmin;

  beforeAll(async () => {
    t = await TestApp.create();
  });

  beforeEach(async () => {
    await t.reset();
    admin = await t.activateSuperAdmin();
    await t.clearRateLimits();
  });

  afterAll(async () => {
    await t.close();
  });

  const saveContent = (patch: (content: typeof DEFAULT_WEBSITE_CONTENT) => void) => {
    const content = structuredClone(DEFAULT_WEBSITE_CONTENT);
    patch(content);
    return t.http().put('/api/v1/website/content').set(admin.auth).send(content);
  };

  it('ochiq sayt login so‘ramaydi; narx standart holatda yashirin', async () => {
    await t.prisma.menuPackage.create({
      data: { name: 'Premium', price: new Prisma.Decimal('45000000'), guestCount: 300 },
    });
    await t.prisma.menuPackage.create({
      data: { name: 'Yashirin', price: new Prisma.Decimal('1'), isActive: false },
    });

    const res = await t.http().get('/api/v1/public/site').expect(200);
    const site = res.body.data;
    expect(site.brand.name).toBe('Gavhar');
    expect(site.content.hero.title.uz).toBe(DEFAULT_WEBSITE_CONTENT.hero.title.uz);
    expect(site.packages).toHaveLength(1);
    expect(site.packages[0]).toMatchObject({ name: 'Premium', guestCount: 300, price: null });
    // Ichki ma'lumot chiqmaydi.
    expect(JSON.stringify(site)).not.toMatch(/sortOrder|isActive|updatedAt/);
  });

  it('admin narxni yoqadi, bo‘limni o‘chiradi — sayt darhol o‘zgaradi', async () => {
    await t.prisma.menuPackage.create({
      data: { name: 'Standart', price: new Prisma.Decimal('30000000'), guestCount: 200 },
    });
    await saveContent((content) => {
      content.sections.prices = true;
      content.hero.title.uz = 'Yangi sarlavha';
      content.contact.mapUrl = 'https://maps.app.goo.gl/abc';
    }).expect(200);

    let site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.content.hero.title.uz).toBe('Yangi sarlavha');
    expect(site.packages[0].price).toBe('30000000.00');

    await saveContent((content) => {
      content.sections.packages = false;
    }).expect(200);
    site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.packages).toEqual([]);
  });

  it('zallar va bo‘sh/band kalendar: faqat sana chiqadi, mijoz ma’lumoti yo‘q', async () => {
    const hall = await t.prisma.hall.create({ data: { name: 'Katta zal', capacity: 600 } });
    await t.prisma.hall.create({ data: { name: 'Ta’mirda', capacity: 90, status: 'MAINTENANCE' } });
    const client = await t.prisma.client.create({
      data: { fullName: 'Maxfiy Mijoz', phone: '+998901112233' },
    });
    const inTenDays = new Date(Date.now() + 10 * 86_400_000);
    inTenDays.setUTCHours(12, 0, 0, 0);
    const event = (status: 'CONFIRMED' | 'CANCELLED', startAt: Date) =>
      t.prisma.event.create({
        data: {
          clientId: client.id,
          hallId: hall.id,
          type: 'WEDDING',
          status,
          startAt,
          endAt: new Date(startAt.getTime() + 5 * 3_600_000),
          guestCount: 300,
          packageAmount: new Prisma.Decimal('1000'),
          totalAmount: new Prisma.Decimal('1000'),
        },
      });
    await event('CONFIRMED', inTenDays);
    await event('CANCELLED', new Date(inTenDays.getTime() + 86_400_000));

    const site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.halls).toEqual([
      { id: hall.id, name: 'Katta zal', capacity: 600, description: null, images: [] },
    ]);
    expect(site.calendar.hallCount).toBe(1);
    expect(site.calendar.busy).toHaveLength(1); // bekor qilingani band emas
    expect(site.calendar.busy[0].halls).toBe(1);
    expect(site.calendar.busy[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(site)).not.toMatch(/Maxfiy|998901112233|totalAmount/);

    await saveContent((content) => {
      content.sections.calendar = false;
      content.sections.halls = false;
    }).expect(200);
    const hidden = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(hidden.halls).toEqual([]);
    expect(hidden.calendar).toBeNull();
  });

  it('xizmatlar ikonkasi, fikrlar va savol-javob: bo‘shlari saytga chiqmaydi', async () => {
    await saveContent((content) => {
      content.features[0]!.icon = 'cake';
      content.testimonials = [
        { name: 'Dilnoza', caption: { uz: 'Kelin', ru: '' }, text: { uz: 'Ajoyib to‘y!', ru: '' } },
        { name: '', caption: { uz: '', ru: '' }, text: { uz: '', ru: '' } },
      ];
      content.faq = [{ question: { uz: 'Savol?', ru: '' }, answer: { uz: '', ru: '' } }];
    }).expect(200);
    const site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.content.features[0].icon).toBe('cake');
    expect(site.content.testimonials).toHaveLength(1);
    expect(site.content.faq).toEqual([]);

    await saveContent((content) => {
      (content.features[0] as { icon: string }).icon = 'rocket';
    }).expect(400);
  });

  it('xaritadagi nuqta saqlanadi, olib tashlanadi; noto‘g‘ri koordinata rad etiladi', async () => {
    await saveContent((content) => {
      content.contact.location = { lat: 41.3111234567, lng: 69.2797 };
    }).expect(200);
    let site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.content.contact.location).toEqual({ lat: 41.311123, lng: 69.2797 });

    await saveContent((content) => {
      content.contact.location = { lat: 95, lng: 69 };
    }).expect(400);
    await saveContent((content) => {
      (content.contact as { location: unknown }).location = { lat: '41', lng: 69 };
    }).expect(400);

    await saveContent((content) => {
      content.contact.location = null;
    }).expect(200);
    site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.content.contact.location).toBeNull();
  });

  it('xavfli havola va noto‘g‘ri maydonlar rad etiladi', async () => {
    await saveContent((content) => {
      content.contact.mapUrl = 'javascript:alert(1)';
    }).expect(400);
    await saveContent((content) => {
      content.contact.instagram = 'http://instagram.com/x';
    }).expect(400);
    await saveContent((content) => {
      content.stats = Array.from({ length: 5 }, () => content.stats[0]!);
    }).expect(400);
  });

  it('bosh ekran rasmlari: yuklash, tartib, o‘chirish', async () => {
    const first = await t
      .http()
      .post('/api/v1/website/images/HERO')
      .set(admin.auth)
      .attach('file', await png(), { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const second = await t
      .http()
      .post('/api/v1/website/images/HERO')
      .set(admin.auth)
      .attach('file', await png(), { filename: 'b.png', contentType: 'image/png' })
      .expect(201);
    expect(first.body.data).toHaveLength(1);
    const [a, b] = second.body.data as { id: string }[];

    const reordered = await t
      .http()
      .put('/api/v1/website/images/HERO/order')
      .set(admin.auth)
      .send({ ids: [b!.id, a!.id] })
      .expect(200);
    expect(reordered.body.data.map((image: { id: string }) => image.id)).toEqual([b!.id, a!.id]);

    const site = (await t.http().get('/api/v1/public/site').expect(200)).body.data;
    expect(site.heroImages).toHaveLength(2);
    expect(site.heroImages[0]).toEqual({ url: expect.any(String), thumbUrl: expect.any(String) });

    await t.http().delete(`/api/v1/website/images/${a!.id}`).set(admin.auth).expect(200);
    await t.http().post('/api/v1/website/images/OTHER').set(admin.auth).expect(400);
  });

  it('bron so‘rovi: saqlanadi, bot tuzog‘i jim o‘tadi, xato telefon rad etiladi', async () => {
    await t
      .http()
      .post('/api/v1/public/leads')
      .send({
        fullName: 'Anvar Karimov',
        phone: '+998 (90) 123-45-67',
        eventDate: '2027-05-20',
        guestCount: 300,
        message: 'Kuzda to‘y',
      })
      .expect(201);
    await t
      .http()
      .post('/api/v1/public/leads')
      .send({ fullName: 'Bot', phone: '+998901111111', company: 'spam' })
      .expect(201);
    await t
      .http()
      .post('/api/v1/public/leads')
      .send({ fullName: 'Ali', phone: '90 123' })
      .expect(400);

    const list = await t.http().get('/api/v1/website/leads').set(admin.auth).expect(200);
    expect(list.body.data).toHaveLength(1);
    const lead = list.body.data[0];
    expect(lead).toMatchObject({
      fullName: 'Anvar Karimov',
      phone: '+998901234567',
      eventDate: '2027-05-20',
      guestCount: 300,
      status: 'NEW',
    });

    const overview = await t.http().get('/api/v1/website').set(admin.auth).expect(200);
    expect(overview.body.data.newLeads).toBe(1);

    await t
      .http()
      .patch(`/api/v1/website/leads/${lead.id}`)
      .set(admin.auth)
      .send({ status: 'CONTACTED', note: 'Qo‘ng‘iroq qilindi' })
      .expect(200);
    const contacted = await t
      .http()
      .get('/api/v1/website/leads?status=CONTACTED')
      .set(admin.auth)
      .expect(200);
    expect(contacted.body.data[0].note).toBe('Qo‘ng‘iroq qilindi');

    await t.http().delete(`/api/v1/website/leads/${lead.id}`).set(admin.auth).expect(204);
  });

  it('forma o‘chiq bo‘lsa so‘rov qabul qilinmaydi', async () => {
    await saveContent((content) => {
      content.sections.booking = false;
    }).expect(200);
    await t
      .http()
      .post('/api/v1/public/leads')
      .send({ fullName: 'Anvar', phone: '+998901234567' })
      .expect(403);
  });

  it('boshqaruv faqat ruxsati borlarga: ADMIN — ha, oshpaz va mehmon — yo‘q', async () => {
    await t.http().get('/api/v1/website').expect(401);

    const manager = await t.createActiveUser(admin, {
      email: 'admin@gavhar.test',
      fullName: 'Admin',
      roleId: await t.roleId('ADMIN'),
    });
    await t.http().get('/api/v1/website').set(manager.auth).expect(200);

    const cook = await t.createActiveUser(admin, {
      email: 'cook@gavhar.test',
      fullName: 'Oshpaz',
      roleId: await t.roleId('COOK'),
    });
    await t.http().get('/api/v1/website').set(cook.auth).expect(403);
    await t.http().get('/api/v1/website/leads').set(cook.auth).expect(403);
  });
});
