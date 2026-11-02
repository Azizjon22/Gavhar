import type { TFunction } from 'i18next';

const SYSTEM_ROLE_KEYS = new Set(['SUPER_ADMIN', 'ADMIN', 'ZAVZAL', 'COOK']);

interface RoleText {
  key?: string;
  name: string;
  description?: string | null;
}

const systemKey = (role: RoleText): string | null =>
  role.key && SYSTEM_ROLE_KEYS.has(role.key) ? role.key : null;

/** Tizim rollari joriy tilda; boshqa rollar nomi foydalanuvchi yozganicha qoladi. */
export const roleName = (role: RoleText, t: TFunction): string => {
  const key = systemKey(role);
  return key ? t(`roles.systemRoles.${key}.name`) : role.name;
};

export const roleDescription = (role: RoleText, t: TFunction): string | null => {
  const key = systemKey(role);
  return key ? t(`roles.systemRoles.${key}.description`) : (role.description ?? null);
};
