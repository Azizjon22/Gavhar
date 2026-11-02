import { http } from '@/lib/api-client';
import type { AuthSession, SessionInfo } from '../types/auth.types';

export const authApi = {
  login: (body: { email: string; password: string }) => http.post<AuthSession>('/auth/login', body),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    http.post('/auth/change-password', body),

  sessions: () => http.get<SessionInfo[]>('/auth/sessions'),
  revokeSession: (id: string) => http.delete(`/auth/sessions/${id}`),
  revokeOtherSessions: () => http.delete<{ revoked: number }>('/auth/sessions'),
};

export const authKeys = {
  sessions: ['auth', 'sessions'] as const,
};
