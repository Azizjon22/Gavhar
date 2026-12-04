/**
 * Sayt matnlari va sozlamalari — `settings` jadvalida `website` kaliti ostida JSON.
 * Har bir matn ikki tilda; rus tili bo'sh bo'lsa sayt o'zbekchasini ko'rsatadi.
 */
export interface Localized {
  uz: string;
  ru: string;
}

export interface WebsiteStat {
  value: string;
  label: Localized;
}

/** Xizmat kartasidagi belgi — saytda chiziqli ikonka bo'lib chiqadi. */
export const SERVICE_ICONS = [
  'hall',
  'dish',
  'camera',
  'music',
  'light',
  'flower',
  'car',
  'cake',
  'mic',
  'ring',
  'parking',
  'star',
] as const;
export type ServiceIcon = (typeof SERVICE_ICONS)[number];

/** "Xizmatlarimiz" kartasi (oldingi nomi — afzallik). */
export interface WebsiteFeature {
  icon: ServiceIcon;
  title: Localized;
  text: Localized;
}

/** Haqiqiy mijoz fikri — admin o'zi yozadi (standartda bo'sh: o'ylab topilgan sharh yo'q). */
export interface WebsiteTestimonial {
  name: string;
  /** Masalan "2026-yil, may" yoki "Kuyov". */
  caption: Localized;
  text: Localized;
}

export interface WebsiteFaq {
  question: Localized;
  answer: Localized;
}

export interface WebsiteSections {
  /** Menyu paketlari bo'limi. */
  packages: boolean;
  /** Paket narxlarini ko'rsatish (o'chiq bo'lsa — "Narx uchun qo'ng'iroq qiling"). */
  prices: boolean;
  gallery: boolean;
  /** Bron so'rovi formasi. */
  booking: boolean;
  map: boolean;
  /** Zallar (nomi, sig'imi, rasmlari) — "Zallar" bo'limidagi ma'lumotdan. */
  halls: boolean;
  /** Bo'sh/band sanalar kalendari — faqat sana, mijoz ma'lumoti chiqmaydi. */
  calendar: boolean;
  testimonials: boolean;
  faq: boolean;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface WebsiteContact {
  address: Localized;
  /** Google Maps havolasi (ixtiyoriy) — "Yo'nalish" tugmasi shu yerga olib boradi. */
  mapUrl: string;
  /** Xaritadagi aniq nuqta — admin xaritaga bosib qo'yadi. Saytda shu yerga pin tushadi. */
  location: GeoPoint | null;
  workingHours: Localized;
  instagram: string;
  telegram: string;
  email: string;
}

export interface WebsiteContent {
  hero: { eyebrow: Localized; title: Localized; subtitle: Localized };
  about: { title: Localized; text: Localized };
  stats: WebsiteStat[];
  features: WebsiteFeature[];
  testimonials: WebsiteTestimonial[];
  faq: WebsiteFaq[];
  sections: WebsiteSections;
  /** Saytda ko'rinadigan galereya albomlari; bo'sh — hammasi. */
  galleryAlbumIds: string[];
  contact: WebsiteContact;
  seo: { title: Localized; description: Localized };
}

export const MAX_STATS = 4;
export const MAX_FEATURES = 8;
export const MAX_TESTIMONIALS = 8;
export const MAX_FAQ = 12;
export const MAX_HERO_IMAGES = 10;
export const MAX_ABOUT_IMAGES = 6;

const l = (uz: string, ru: string): Localized => ({ uz, ru });

/** Admin hali hech narsa yozmagan bo'lsa ham sayt chiroyli va to'liq ko'rinadi. */
export const DEFAULT_WEBSITE_CONTENT: WebsiteContent = {
  hero: {
    eyebrow: l("To'yxona · Wedding Studio", 'Тойхана · Wedding Studio'),
    title: l(
      'Hayotingizning eng go‘zal kuni — Gavhar’da',
      'Самый красивый день вашей жизни — в Gavhar',
    ),
    subtitle: l(
      'Nafis zal, mazali dasturxon va har bir detalga e’tibor. To‘yingizni biz bilan unutilmas qiling.',
      'Изысканный зал, щедрый дастархан и внимание к каждой детали. Сделайте свою свадьбу незабываемой вместе с нами.',
    ),
  },
  about: {
    title: l('Biz haqimizda', 'О нас'),
    text: l(
      'Gavhar — to‘y va tantanalar uchun zamonaviy to‘yxona. Bizda keng va yorug‘ zal, tajribali oshpazlar, xizmat ko‘rsatish jamoasi va Wedding Studio bir joyda: siz faqat bayramdan zavqlanasiz, qolganini biz o‘z zimmamizga olamiz.',
      'Gavhar — современная тойхана для свадеб и торжеств. Просторный светлый зал, опытные повара, команда обслуживания и Wedding Studio в одном месте: вы просто наслаждаетесь праздником, а всё остальное мы берём на себя.',
    ),
  },
  stats: [
    { value: '500+', label: l('mehmon sig‘imi', 'гостей вмещает зал') },
    { value: '1000+', label: l('o‘tkazilgan to‘y', 'проведённых свадеб') },
    { value: '10+', label: l('yillik tajriba', 'лет опыта') },
    { value: '24/7', label: l('aloqadamiz', 'на связи') },
  ],
  features: [
    {
      icon: 'hall',
      title: l('Nafis zal', 'Изысканный зал'),
      text: l(
        'Keng va yorug‘ zal, baland shift, sahna va kelin-kuyov uchun alohida joy.',
        'Просторный светлый зал, высокие потолки, сцена и отдельное место для молодых.',
      ),
    },
    {
      icon: 'dish',
      title: l('Mazali dasturxon', 'Щедрый дастархан'),
      text: l(
        'Tajribali oshpazlarimiz milliy va Yevropa taomlarini sevib tayyorlaydi.',
        'Наши опытные повара с любовью готовят национальные и европейские блюда.',
      ),
    },
    {
      icon: 'camera',
      title: l('Foto va video', 'Фото и видео'),
      text: l(
        'Wedding Studio: to‘y kuningizni professional foto va videoda saqlab qolamiz.',
        'Wedding Studio: сохраним ваш день в профессиональных фото и видео.',
      ),
    },
    {
      icon: 'music',
      title: l('Ovoz va yorug‘lik', 'Звук и свет'),
      text: l(
        'Zamonaviy ovoz tizimi, sahna yorug‘ligi va ekran — bayram ruhi uchun.',
        'Современный звук, сценический свет и экран — для настоящего праздника.',
      ),
    },
    {
      icon: 'flower',
      title: l('Bezak', 'Декор'),
      text: l(
        'Zal, sahna va stollar bezagi — siz tanlagan uslub va ranglarda.',
        'Оформление зала, сцены и столов — в выбранном вами стиле и цветах.',
      ),
    },
    {
      icon: 'parking',
      title: l('Qulay joylashuv', 'Удобное расположение'),
      text: l(
        'Mehmonlaringiz uchun qulay yo‘l va avtomashina to‘xtash joyi.',
        'Удобный подъезд и парковка для ваших гостей.',
      ),
    },
  ],
  // Haqiqiy fikrlarni admin qo'shadi — standartda o'ylab topilgan sharh ko'rsatilmaydi.
  testimonials: [],
  faq: [
    {
      question: l('Sanani qanday band qilaman?', 'Как забронировать дату?'),
      answer: l(
        'Saytda so‘rov qoldiring yoki qo‘ng‘iroq qiling. Menejerimiz bo‘sh sanalarni aytadi, zalni ko‘rsatadi va shartlarni tushuntiradi.',
        'Оставьте заявку на сайте или позвоните. Менеджер расскажет о свободных датах, покажет зал и объяснит условия.',
      ),
    },
    {
      question: l('Zalni oldindan ko‘rsam bo‘ladimi?', 'Можно ли заранее посмотреть зал?'),
      answer: l(
        'Albatta. Qo‘ng‘iroq qilib qulay vaqtni kelishib oling — zalni va menyuni joyida ko‘rsatamiz.',
        'Конечно. Позвоните и договоритесь об удобном времени — покажем зал и меню на месте.',
      ),
    },
    {
      question: l('Menyuni o‘zgartirsa bo‘ladimi?', 'Можно ли изменить меню?'),
      answer: l(
        'Paketlar asos sifatida beriladi; taomlar tarkibini menejer bilan kelishib olasiz.',
        'Пакеты — это основа; состав блюд можно обсудить с менеджером.',
      ),
    },
    {
      question: l('Narxga nimalar kiradi?', 'Что входит в стоимость?'),
      answer: l(
        'Har bir paketda nima borligi yozilgan. Qo‘shimcha xizmatlar narxini menejer oldindan aytadi.',
        'Состав каждого пакета указан. Стоимость дополнительных услуг менеджер сообщит заранее.',
      ),
    },
  ],
  sections: {
    packages: true,
    prices: false,
    gallery: true,
    booking: true,
    map: true,
    halls: true,
    calendar: true,
    testimonials: true,
    faq: true,
  },
  galleryAlbumIds: [],
  contact: {
    address: l('', ''),
    mapUrl: '',
    location: null,
    workingHours: l('Har kuni 09:00 — 23:00', 'Ежедневно 09:00 — 23:00'),
    instagram: '',
    telegram: '',
    email: '',
  },
  seo: {
    title: l('Gavhar — to‘yxona va Wedding Studio', 'Gavhar — тойхана и Wedding Studio'),
    description: l(
      'Gavhar to‘yxonasi: nafis zal, menyu paketlari, foto va video xizmatlari. To‘y uchun bron so‘rovini qoldiring.',
      'Тойхана Gavhar: изысканный зал, меню-пакеты, фото и видео. Оставьте заявку на бронь свадьбы.',
    ),
  },
};

const str = (value: unknown, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

const loc = (value: unknown, fallback: Localized): Localized => {
  const source = (value ?? {}) as Partial<Localized>;
  return { uz: str(source.uz, fallback.uz), ru: str(source.ru, fallback.ru) };
};

const point = (value: unknown): GeoPoint | null => {
  const source = (value ?? {}) as Partial<GeoPoint>;
  const { lat, lng } = source;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  // ~1 m aniqlik yetarli — bazada keraksiz uzun sonlar saqlanmasin.
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
};

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const icon = (value: unknown, index: number): ServiceIcon =>
  SERVICE_ICONS.includes(value as ServiceIcon)
    ? (value as ServiceIcon)
    : (SERVICE_ICONS[index % SERVICE_ICONS.length] as ServiceIcon);

const EMPTY: Localized = { uz: '', ru: '' };

/**
 * Bazadagi JSON'ni to'liq tuzilmaga keltiradi: yetishmagan maydon standart qiymatdan
 * olinadi. Shunday qilib keyin yangi maydon qo'shilsa ham eski yozuv buzilmaydi.
 */
export function normalizeContent(raw: unknown): WebsiteContent {
  const d = DEFAULT_WEBSITE_CONTENT;
  const v = (raw ?? {}) as Partial<Record<keyof WebsiteContent, Record<string, unknown>>> & {
    stats?: unknown;
    features?: unknown;
    testimonials?: unknown;
    faq?: unknown;
    galleryAlbumIds?: unknown;
  };
  const hero = v.hero ?? {};
  const about = v.about ?? {};
  const sections = v.sections ?? {};
  const contact = v.contact ?? {};
  const seo = v.seo ?? {};
  return {
    hero: {
      eyebrow: loc(hero.eyebrow, d.hero.eyebrow),
      title: loc(hero.title, d.hero.title),
      subtitle: loc(hero.subtitle, d.hero.subtitle),
    },
    about: { title: loc(about.title, d.about.title), text: loc(about.text, d.about.text) },
    stats: Array.isArray(v.stats)
      ? (v.stats as Partial<WebsiteStat>[]).slice(0, MAX_STATS).map((stat) => ({
          value: str(stat?.value, ''),
          label: loc(stat?.label, { uz: '', ru: '' }),
        }))
      : d.stats,
    features: Array.isArray(v.features)
      ? (v.features as Partial<WebsiteFeature>[]).slice(0, MAX_FEATURES).map((feature, i) => ({
          icon: icon(feature?.icon, i),
          title: loc(feature?.title, EMPTY),
          text: loc(feature?.text, EMPTY),
        }))
      : d.features,
    testimonials: Array.isArray(v.testimonials)
      ? (v.testimonials as Partial<WebsiteTestimonial>[])
          .slice(0, MAX_TESTIMONIALS)
          .map((item) => ({
            name: str(item?.name, ''),
            caption: loc(item?.caption, EMPTY),
            text: loc(item?.text, EMPTY),
          }))
      : d.testimonials,
    faq: Array.isArray(v.faq)
      ? (v.faq as Partial<WebsiteFaq>[]).slice(0, MAX_FAQ).map((item) => ({
          question: loc(item?.question, EMPTY),
          answer: loc(item?.answer, EMPTY),
        }))
      : d.faq,
    sections: {
      packages: bool(sections.packages, d.sections.packages),
      prices: bool(sections.prices, d.sections.prices),
      gallery: bool(sections.gallery, d.sections.gallery),
      booking: bool(sections.booking, d.sections.booking),
      map: bool(sections.map, d.sections.map),
      halls: bool(sections.halls, d.sections.halls),
      calendar: bool(sections.calendar, d.sections.calendar),
      testimonials: bool(sections.testimonials, d.sections.testimonials),
      faq: bool(sections.faq, d.sections.faq),
    },
    galleryAlbumIds: Array.isArray(v.galleryAlbumIds)
      ? (v.galleryAlbumIds as unknown[]).filter((id): id is string => typeof id === 'string')
      : d.galleryAlbumIds,
    contact: {
      address: loc(contact.address, d.contact.address),
      mapUrl: str(contact.mapUrl, d.contact.mapUrl),
      location: point(contact.location),
      workingHours: loc(contact.workingHours, d.contact.workingHours),
      instagram: str(contact.instagram, d.contact.instagram),
      telegram: str(contact.telegram, d.contact.telegram),
      email: str(contact.email, d.contact.email),
    },
    seo: {
      title: loc(seo.title, d.seo.title),
      description: loc(seo.description, d.seo.description),
    },
  };
}
