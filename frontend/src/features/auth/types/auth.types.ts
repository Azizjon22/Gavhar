export interface AuthRole {
  id: string;
  key: string;
  name: string;
}

export interface AuthProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: AuthRole;
  permissions: string[];
  mustChangePassword: boolean;
}

export interface AuthSession {
  accessToken: string;
  expiresIn: number;
  user: AuthProfile;
  csrfToken: string;
}

export interface SessionInfo {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent?: boolean;
}
