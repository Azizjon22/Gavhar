import { Injectable } from '@nestjs/common';
import {
  EventStatus,
  HallStatus,
  Prisma,
  WebsiteImageSlot,
  WebsiteLeadStatus,
} from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import {
  addDays,
  fromDbDate,
  localDate,
  startOfLocalDay,
  toDbDate,
} from '@/common/utils/app-date.util';
import { AppConfigService } from '@/config/app-config.service';
import { PrismaService } from '@/infrastructure/prisma/prisma.service';
import { PhotoService } from '@/infrastructure/storage/photo.service';
import { AuditService } from '@/modules/audit/audit.service';
import { GalleryService } from '@/modules/gallery/gallery.service';
import { HallsService } from '@/modules/halls/halls.service';
import { MenuService } from '@/modules/menu/menu.service';
import { SettingsService } from '@/modules/settings/settings.service';
import { TelegramService } from '@/modules/telegram/telegram.service';
import { CreateLeadDto, ListLeadsDto, UpdateLeadDto, WebsiteContentDto } from './dto/website.dto';
import {
  MAX_ABOUT_IMAGES,
  MAX_HERO_IMAGES,
  type WebsiteContent,
  normalizeContent,
} from './website.content';

const CONTENT_KEY = 'website';
/** Saytda bitta albomdan ko'rsatiladigan eng ko'p rasm/video. */
const ALBUM_ITEMS_ON_SITE = 30;
/** Kalendar necha kun oldinga ko'rsatiladi. */
const CALENDAR_DAYS = 400;
/** Band hisoblanadigan holatlar (bekor qilingan va o'chirilgan — bo'sh). */
const BUSY_STATUSES: EventStatus[] = [
  EventStatus.REQUEST,
  EventStatus.CONFIRMED,
  EventStatus.COMPLETED,
];

const IMAGE_LIMIT: Record<WebsiteImageSlot, number> = {
  HERO: MAX_HERO_IMAGES,
  ABOUT: MAX_ABOUT_IMAGES,
};

type LeadRecord = Prisma.WebsiteLeadGetPayload<object>;

const leadView = (lead: LeadRecord) => ({
  id: lead.id,
  fullName: lead.fullName,
  phone: lead.phone,
  eventDate: lead.eventDate ? fromDbDate(lead.eventDate) : null,
  guestCount: lead.guestCount,
  message: lead.message,
  status: lead.status,
  note: lead.note,
  createdAt: lead.createdAt,
  updatedAt: lead.updatedAt,
});

const leadNotFound = () => AppException.notFound('WEBSITE_LEAD_NOT_FOUND', "So'rov topilmadi");

/**
 * gavhar.uz — mijozlar uchun ochiq sayt. Matn, rasm va bo'limlarni admin panelidan
 * boshqaradi; menyu paketlari va galereya mavjud bo'limlardan olinadi (qayta kiritilmaydi).
 */
@Injectable()
export class WebsiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotoService,
    private readonly audit: AuditService,
    private readonly menu: MenuService,
    private readonly gallery: GalleryService,
    private readonly settings: SettingsService,
    private readonly telegram: TelegramService,
    private readonly halls: HallsService,
    private readonly config: AppConfigService,
  ) {}

  // ── Matnlar ──────────────────────────────────────────────────────────────

  async content(): Promise<WebsiteContent> {
    const row = await this.prisma.setting.findUnique({ where: { key: CONTENT_KEY } });
    return normalizeContent(row?.value);
  }

  async updateContent(dto: WebsiteContentDto): Promise<WebsiteContent> {
    const before = await this.content();
    const next = normalizeContent(dto);
    // Faqat mavjud albomlar saqlanadi (o'chirilgani ro'yxatda qolib ketmasin).
    if (next.galleryAlbumIds.length > 0) {
      const albums = await this.prisma.galleryAlbum.findMany({
        where: { id: { in: next.galleryAlbumIds }, deletedAt: null },
        select: { id: true },
      });
      const known = new Set(albums.map((album) => album.id));
      next.galleryAlbumIds = next.galleryAlbumIds.filter((id) => known.has(id));
    }
    await this.prisma.$transaction(async (tx) => {
      const value = next as unknown as Prisma.InputJsonObject;
      await tx.setting.upsert({
        where: { key: CONTENT_KEY },
        update: { value },
        create: { key: CONTENT_KEY, value },
      });
      await this.audit.log(
        {
          action: 'website.update',
          resource: 'settings',
          resourceId: CONTENT_KEY,
          before: { sections: before.sections, hero: before.hero.title.uz },
          after: { sections: next.sections, hero: next.hero.title.uz },
        },
        tx,
      );
    });
    return next;
  }

  // ── Rasmlar ──────────────────────────────────────────────────────────────

  async images(slot: WebsiteImageSlot) {
    const rows = await this.prisma.websiteImage.findMany({
      where: { slot },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const views = await Promise.all(
      rows.map(async (row) => {
        const urls = await this.photos.urls(row.objectKey, row.thumbKey);
        return urls ? { id: row.id, ...urls } : null;
      }),
    );
    return views.filter((view): view is NonNullable<typeof view> => view !== null);
  }

  async addImage(slot: WebsiteImageSlot, file: Express.Multer.File | undefined) {
    const count = await this.prisma.websiteImage.count({ where: { slot } });
    if (count >= IMAGE_LIMIT[slot]) {
      throw AppException.conflict(
        'WEBSITE_IMAGE_LIMIT',
        `Bu bo'limga ko'pi bilan ${IMAGE_LIMIT[slot]} ta rasm qo'yiladi`,
      );
    }
    const photo = await this.photos.store('website', file);
    const last = await this.prisma.websiteImage.aggregate({
      where: { slot },
      _max: { sortOrder: true },
    });
    const image = await this.prisma.websiteImage.create({
      data: { slot, ...photo, sortOrder: (last._max.sortOrder ?? -1) + 1 },
    });
    await this.audit.log({
      action: 'website.image_add',
      resource: 'website_image',
      resourceId: image.id,
      after: { slot },
    });
    return this.images(slot);
  }

  async removeImage(id: string) {
    const image = await this.prisma.websiteImage.findUnique({ where: { id } });
    if (!image) throw AppException.notFound('WEBSITE_IMAGE_NOT_FOUND', 'Rasm topilmadi');
    await this.prisma.websiteImage.delete({ where: { id } });
    await this.photos.remove(image.objectKey, image.thumbKey);
    await this.audit.log({
      action: 'website.image_remove',
      resource: 'website_image',
      resourceId: id,
      before: { slot: image.slot },
    });
    return this.images(image.slot);
  }

  async reorderImages(slot: WebsiteImageSlot, ids: string[]) {
    const rows = await this.prisma.websiteImage.findMany({ where: { slot }, select: { id: true } });
    const known = new Set(rows.map((row) => row.id));
    if (ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw AppException.badRequest(
        'WEBSITE_IMAGE_ORDER_INVALID',
        "Tartib ro'yxati shu bo'limdagi barcha rasmlarni o'z ichiga olishi kerak",
      );
    }
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.websiteImage.update({ where: { id }, data: { sortOrder: index } }),
      ),
    );
    return this.images(slot);
  }

  /** Admin sahifasi uchun hammasi bitta so'rovda. */
  async overview() {
    const [content, heroImages, aboutImages, albums, newLeads] = await Promise.all([
      this.content(),
      this.images(WebsiteImageSlot.HERO),
      this.images(WebsiteImageSlot.ABOUT),
      this.prisma.galleryAlbum.findMany({
        where: { deletedAt: null },
        select: { id: true, title: true, _count: { select: { items: true } } },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.websiteLead.count({ where: { status: WebsiteLeadStatus.NEW } }),
    ]);
    return {
      content,
      heroImages,
      aboutImages,
      albums: albums.map((album) => ({
        id: album.id,
        title: album.title,
        itemCount: album._count.items,
      })),
      newLeads,
    };
  }

  // ── Ochiq sayt ───────────────────────────────────────────────────────────

  /**
   * Saytga kerak bo'lgan hamma narsa — login talab qilmaydi. Faqat ko'rsatishga
   * ruxsat berilgan ma'lumot: moliya, mijozlar va ichki yozuvlar umuman yo'q.
   */
  async publicSite() {
    const content = await this.content();
    const { sections } = content;
    const [brand, heroImages, aboutImages, packages, albums, halls, calendar] = await Promise.all([
      this.settings.getBrand(),
      this.images(WebsiteImageSlot.HERO),
      this.images(WebsiteImageSlot.ABOUT),
      sections.packages ? this.menu.listPackages({ activeOnly: true }) : Promise.resolve([]),
      sections.gallery ? this.gallery.listAlbums() : Promise.resolve([]),
      sections.halls || sections.calendar
        ? this.halls.list({ status: HallStatus.ACTIVE })
        : Promise.resolve([]),
      sections.calendar ? this.busyDates() : Promise.resolve(null),
    ]);

    const chosen = content.galleryAlbumIds;
    const shownAlbums = (
      chosen.length > 0
        ? chosen
            .map((id) => albums.find((album) => album.id === id))
            .filter((album): album is (typeof albums)[number] => album !== undefined)
        : albums
    )
      .map((album) => ({
        id: album.id,
        title: album.title,
        description: album.description,
        items: album.items
          .filter((item) => item.processingStatus !== 'PROCESSING')
          .slice(0, ALBUM_ITEMS_ON_SITE)
          .map((item) => ({
            id: item.id,
            kind: item.kind,
            url: item.url,
            thumbUrl: item.thumbUrl,
            width: item.width,
            height: item.height,
          })),
      }))
      .filter((album) => album.items.length > 0);

    return {
      brand: { name: brand.name, phones: brand.phones, logo: brand.logo },
      content: {
        hero: content.hero,
        about: content.about,
        stats: content.stats.filter((stat) => stat.value && stat.label.uz),
        features: content.features.filter((feature) => feature.title.uz),
        testimonials: sections.testimonials
          ? content.testimonials.filter((item) => item.name && item.text.uz)
          : [],
        faq: sections.faq ? content.faq.filter((item) => item.question.uz && item.answer.uz) : [],
        sections,
        contact: content.contact,
        seo: content.seo,
      },
      heroImages: heroImages.map(({ url, thumbUrl }) => ({ url, thumbUrl })),
      aboutImages: aboutImages.map(({ url, thumbUrl }) => ({ url, thumbUrl })),
      packages: packages.map((pkg) => ({
        id: pkg.id,
        name: pkg.name,
        description: pkg.description,
        badge: pkg.badge,
        guestCount: pkg.guestCount,
        packageType: pkg.packageType,
        // Narx faqat admin ruxsat bersa chiqadi.
        price: sections.prices ? pkg.price : null,
        cover: pkg.cover,
        sections: pkg.sections.map((section) => ({
          nameUz: section.nameUz,
          nameRu: section.nameRu,
          kindsCount: section.kindsCount,
          items: section.items,
        })),
      })),
      albums: shownAlbums,
      halls: sections.halls
        ? halls.map((hall) => ({
            id: hall.id,
            name: hall.name,
            capacity: hall.capacity,
            description: hall.description,
            images: hall.images.map(({ url, thumbUrl, width, height }) => ({
              url,
              thumbUrl,
              width,
              height,
            })),
          }))
        : [],
      calendar: calendar && { ...calendar, hallCount: Math.max(halls.length, 1) },
    };
  }

  /**
   * Kelgusi kunlar bo'yicha band zallar soni. Faqat sana va son — mijoz, narx, tur kabi
   * hech qanday ichki ma'lumot saytga chiqmaydi.
   */
  private async busyDates() {
    const timeZone = this.config.app.timezone;
    const from = localDate(new Date(), timeZone);
    const to = addDays(from, CALENDAR_DAYS);
    const events = await this.prisma.event.findMany({
      where: {
        deletedAt: null,
        status: { in: BUSY_STATUSES },
        startAt: { gte: startOfLocalDay(from, timeZone), lt: startOfLocalDay(to, timeZone) },
      },
      select: { startAt: true, hallId: true },
    });
    const halls = new Map<string, Set<string>>();
    for (const event of events) {
      const day = localDate(event.startAt, timeZone);
      const set = halls.get(day) ?? new Set<string>();
      set.add(event.hallId);
      halls.set(day, set);
    }
    return {
      from,
      to,
      busy: [...halls.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, set]) => ({ date, halls: set.size })),
    };
  }

  // ── Bron so'rovlari ──────────────────────────────────────────────────────

  async createLead(dto: CreateLeadDto): Promise<{ received: true }> {
    // Bot to'ldirgan yashirin maydon: muvaffaqiyat ko'rsatamiz, lekin hech narsa saqlamaymiz.
    if (dto.company) return { received: true };
    const content = await this.content();
    if (!content.sections.booking) {
      throw AppException.forbidden('WEBSITE_BOOKING_DISABLED', "Onlayn so'rov hozircha o'chiq");
    }
    const lead = await this.prisma.websiteLead.create({
      data: {
        fullName: dto.fullName,
        phone: dto.phone,
        eventDate: dto.eventDate ? toDbDate(dto.eventDate) : null,
        guestCount: dto.guestCount ?? null,
        message: dto.message ?? null,
      },
    });
    void this.telegram.notifyWebsiteLead(leadView(lead));
    return { received: true };
  }

  async listLeads(query: ListLeadsDto) {
    const leads = await this.prisma.websiteLead.findMany({
      where: query.status ? { status: query.status } : {},
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return leads.map(leadView);
  }

  async updateLead(id: string, dto: UpdateLeadDto) {
    const before = await this.prisma.websiteLead.findUnique({ where: { id } });
    if (!before) throw leadNotFound();
    const lead = await this.prisma.websiteLead.update({
      where: { id },
      data: {
        ...(dto.status && { status: dto.status }),
        ...(dto.note !== undefined && { note: dto.note || null }),
      },
    });
    await this.audit.log({
      action: 'website.lead_update',
      resource: 'website_lead',
      resourceId: id,
      before: { status: before.status },
      after: { status: lead.status },
    });
    return leadView(lead);
  }

  async removeLead(id: string): Promise<void> {
    const lead = await this.prisma.websiteLead.findUnique({ where: { id } });
    if (!lead) throw leadNotFound();
    await this.prisma.websiteLead.delete({ where: { id } });
    await this.audit.log({
      action: 'website.lead_remove',
      resource: 'website_lead',
      resourceId: id,
      before: { fullName: lead.fullName, phone: lead.phone },
    });
  }
}

export type LeadView = ReturnType<typeof leadView>;
