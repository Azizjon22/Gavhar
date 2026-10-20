import { http } from '@/lib/api-client';
import type { ExtraOption, ExtraOptionPayload } from '../types/extra-option.types';

export const extraOptionsApi = {
  list: () => http.get<ExtraOption[]>('/extra-options'),
  create: (body: ExtraOptionPayload) => http.post<ExtraOption>('/extra-options', body),
  update: (id: string, body: ExtraOptionPayload) =>
    http.patch<ExtraOption>(`/extra-options/${id}`, body),
  remove: (id: string) => http.delete(`/extra-options/${id}`),
};

export const extraOptionKeys = {
  all: ['extra-options'] as const,
  list: ['extra-options', 'list'] as const,
};
