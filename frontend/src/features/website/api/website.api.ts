import { http } from '@/lib/api-client';

export interface Localized {
  uz: string;
  ru: string;
}

/** Saytdagi xizmat ikonkalari — backend `SERVICE_ICONS` bilan bir xil. */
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

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface WebsiteContent {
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
  galleryAlbumIds: string[];
  contact: {
    address: Localized;
    mapUrl: string;
    /** Xaritadagi aniq nuqta — saytda pin shu yerga tushadi. */
    location: GeoPoint | null;
    workingHours: Localized;
    instagram: string;
    telegram: string;
    email: string;
  };
  seo: { title: Localized; description: Localized };
}

export type ImageSlot = 'HERO' | 'ABOUT';

export interface WebsiteImage {
  id: string;
  url: string;
  thumbUrl: string;
}

export interface WebsiteOverview {
  content: WebsiteContent;
  heroImages: WebsiteImage[];
  aboutImages: WebsiteImage[];
  albums: { id: string; title: string; itemCount: number }[];
  newLeads: number;
}

export type LeadStatus = 'NEW' | 'CONTACTED' | 'CLOSED';

export interface WebsiteLead {
  id: string;
  fullName: string;
  phone: string;
  eventDate: string | null;
  guestCount: number | null;
  message: string | null;
  status: LeadStatus;
  note: string | null;
  createdAt: string;
}

export const LEAD_STATUSES: readonly LeadStatus[] = ['NEW', 'CONTACTED', 'CLOSED'];
export const MAX_STATS = 4;
export const MAX_FEATURES = 8;
export const MAX_TESTIMONIALS = 8;
export const MAX_FAQ = 12;
export const MAX_IMAGES: Record<ImageSlot, number> = { HERO: 10, ABOUT: 6 };

export const websiteApi = {
  overview: () => http.get<WebsiteOverview>('/website'),
  saveContent: (content: WebsiteContent) => http.put<WebsiteContent>('/website/content', content),
  addImage: (slot: ImageSlot, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return http.post<WebsiteImage[]>(`/website/images/${slot}`, form, { timeout: 120_000 });
  },
  reorderImages: (slot: ImageSlot, ids: string[]) =>
    http.put<WebsiteImage[]>(`/website/images/${slot}/order`, { ids }),
  removeImage: (id: string) => http.delete<WebsiteImage[]>(`/website/images/${id}`),
  leads: (status?: LeadStatus) =>
    http.get<WebsiteLead[]>('/website/leads', { params: status ? { status } : {} }),
  updateLead: (id: string, body: { status?: LeadStatus; note?: string }) =>
    http.patch<WebsiteLead>(`/website/leads/${id}`, body),
  removeLead: (id: string) => http.delete(`/website/leads/${id}`),
};

export const websiteKeys = {
  overview: ['website'] as const,
  leads: (status?: LeadStatus) => ['website', 'leads', status ?? 'all'] as const,
};
