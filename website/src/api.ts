export type Lang = 'uz' | 'ru';

export interface Localized {
  uz: string;
  ru: string;
}

export interface Photo {
  url: string;
  thumbUrl: string;
}

export interface SitePackage {
  id: string;
  name: string;
  description: string | null;
  badge: string | null;
  guestCount: number;
  packageType: 'FULL' | 'FOOD_ONLY';
  /** null — narx yashirin (admin ko'rsatishni o'chirgan). */
  price: string | null;
  cover: Photo | null;
  sections: { nameUz: string; nameRu: string | null; kindsCount: number; items: string[] }[];
}

export interface SiteMedia {
  id: string;
  kind: 'IMAGE' | 'VIDEO';
  url: string;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
}

export interface SiteAlbum {
  id: string;
  title: string;
  description: string | null;
  items: SiteMedia[];
}

export type ServiceIcon =
  | 'hall'
  | 'dish'
  | 'camera'
  | 'music'
  | 'light'
  | 'flower'
  | 'car'
  | 'cake'
  | 'mic'
  | 'ring'
  | 'parking'
  | 'star';

export interface SiteHall {
  id: string;
  name: string;
  capacity: number;
  description: string | null;
  images: (Photo & { width: number | null; height: number | null })[];
}

export interface SiteCalendar {
  /** YYYY-MM-DD, to'yxona vaqt zonasida. */
  from: string;
  to: string;
  busy: { date: string; halls: number }[];
  hallCount: number;
}

export interface SiteData {
  brand: { name: string; phones: string[]; logo: Photo | null };
  content: {
    hero: { eyebrow: Localized; title: Localized; subtitle: Localized };
    about: { title: Localized; text: Localized };
    stats: { value: string; label: Localized }[];
    features: { icon: ServiceIcon; title: Localized; text: Localized }[];
    testimonials: { name: string; caption: Localized; text: Localized }[];
    faq: { question: Localized; answer: Localized }[];
    sections: {
      halls: boolean;
      packages: boolean;
      prices: boolean;
      calendar: boolean;
      gallery: boolean;
      testimonials: boolean;
      faq: boolean;
      booking: boolean;
      map: boolean;
    };
    contact: {
      address: Localized;
      mapUrl: string;
      /** Xaritadagi aniq nuqta (admin qo'yadi). */
      location: { lat: number; lng: number } | null;
      workingHours: Localized;
      instagram: string;
      telegram: string;
      email: string;
    };
    seo: { title: Localized; description: Localized };
  };
  heroImages: Photo[];
  aboutImages: Photo[];
  packages: SitePackage[];
  albums: SiteAlbum[];
  halls: SiteHall[];
  /** null — kalendar o'chiq. Faqat sana va nechta zal band — mijoz ma'lumoti yo'q. */
  calendar: SiteCalendar | null;
}

export interface LeadInput {
  fullName: string;
  phone: string;
  eventDate?: string;
  guestCount?: number;
  message?: string;
  company?: string;
}

const API = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/+$/, '');

/** Ikki tilli matn: rus tili bo'sh bo'lsa — o'zbekchasi. */
export const pick = (value: Localized, lang: Lang): string =>
  (lang === 'ru' ? value.ru.trim() : '') || value.uz;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const body = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string | string[] };
  } | null;
  if (!response.ok) {
    const message = body?.error?.message;
    throw new ApiError(
      Array.isArray(message) ? message.join(', ') : (message ?? ''),
      response.status,
    );
  }
  return body?.data as T;
}

export const siteApi = {
  load: () => request<SiteData>('/public/site'),
  sendLead: (input: LeadInput) =>
    request<{ received: true }>('/public/leads', { method: 'POST', body: JSON.stringify(input) }),
};

/** Xodimlar tizimi — saytning pastidagi "Xodimlar uchun kirish". */
export const APP_URL = (import.meta.env.VITE_APP_URL ?? 'https://app.gavhar.uz').replace(
  /\/+$/,
  '',
);

export const formatPhone = (phone: string): string =>
  phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');

export const formatSum = (value: string, lang: Lang): string =>
  `${Math.round(Number(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${lang === 'ru' ? 'сум' : 'so‘m'}`;
