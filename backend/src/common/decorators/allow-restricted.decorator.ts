import { SetMetadata } from '@nestjs/common';

export const ALLOW_RESTRICTED_KEY = 'auth:allowRestricted';

/**
 * Parolni o'zgartirish majburiy bo'lgan holatda ham ochiq qoladigan endpointlar:
 * profil va parol.
 */
export const AllowRestricted = () => SetMetadata(ALLOW_RESTRICTED_KEY, true);
