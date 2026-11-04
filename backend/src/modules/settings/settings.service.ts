import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/prisma/prisma.service';
import { AppException } from '@/common/errors/app.exception';
import { PhotoService } from '@/infrastructure/storage/photo.service';
import { AuditService } from '@/modules/audit/audit.service';

const BRAND_KEY = 'brand';
export const DEFAULT_BRAND_NAME = 'Gavhar';
/** Hali sozlanmagan bo'lsa — taqdimotdagi asl raqam (Wedding Studio Gavhar). */
export const DEFAULT_BRAND_PHONES: readonly string[] = ['+998954111001'];

interface StoredBrand {
  name: string;
  /** To'yxona aloqa raqamlari ("+998XXXXXXXXX"); taqdimotda ko'rsatiladi. */
  phones: string[];
  logoKey: string | null;
  logoThumbKey: string | null;
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly photos: PhotoService,
  ) {}

  async getBrand() {
    const brand = await this.storedBrand();
    return {
      name: brand.name,
      phones: brand.phones,
      logo: await this.photos.urls(brand.logoKey, brand.logoThumbKey),
    };
  }

  async updateBrandName(name: string) {
    const before = await this.storedBrand();
    await this.saveBrand({ ...before, name }, { name: before.name }, { name });
    return this.getBrand();
  }

  /** Aloqa raqamlari: tartib saqlanadi, takrorlar olib tashlanadi. Bo'sh ro'yxat — raqam yo'q. */
  async updateBrandPhones(phones: string[]) {
    const before = await this.storedBrand();
    const unique = [...new Set(phones)];
    await this.saveBrand(
      { ...before, phones: unique },
      { phones: before.phones },
      { phones: unique },
    );
    return this.getBrand();
  }

  async setBrandLogo(file: Express.Multer.File | undefined) {
    const before = await this.storedBrand();
    const logo = await this.photos.store('brand', file);
    await this.saveBrand(
      { ...before, logoKey: logo.objectKey, logoThumbKey: logo.thumbKey },
      { logo: before.logoKey !== null },
      { logo: true },
    );
    await this.photos.remove(before.logoKey, before.logoThumbKey);
    return this.getBrand();
  }

  async removeBrandLogo() {
    const before = await this.storedBrand();
    if (!before.logoKey) throw AppException.notFound('BRAND_LOGO_NOT_FOUND', 'Logotip yuklanmagan');
    await this.saveBrand(
      { ...before, logoKey: null, logoThumbKey: null },
      { logo: true },
      { logo: false },
    );
    await this.photos.remove(before.logoKey, before.logoThumbKey);
    return this.getBrand();
  }

  private async storedBrand(): Promise<StoredBrand> {
    const row = await this.prisma.setting.findUnique({ where: { key: BRAND_KEY } });
    const value = (row?.value ?? {}) as Partial<StoredBrand>;
    return {
      name: typeof value.name === 'string' && value.name.trim() ? value.name : DEFAULT_BRAND_NAME,
      // Hech qachon saqlanmagan bo'lsa — standart raqam; ataylab tozalangan ([]) bo'lsa — bo'sh.
      phones: Array.isArray(value.phones)
        ? value.phones.filter((phone): phone is string => typeof phone === 'string')
        : [...DEFAULT_BRAND_PHONES],
      logoKey: typeof value.logoKey === 'string' ? value.logoKey : null,
      logoThumbKey: typeof value.logoThumbKey === 'string' ? value.logoThumbKey : null,
    };
  }

  private async saveBrand(brand: StoredBrand, before: object, after: object): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const value = { ...brand } as Prisma.InputJsonObject;
      await tx.setting.upsert({
        where: { key: BRAND_KEY },
        update: { value },
        create: { key: BRAND_KEY, value },
      });
      await this.audit.log(
        { action: 'settings.update', resource: 'settings', resourceId: 'brand', before, after },
        tx,
      );
    });
  }
}
