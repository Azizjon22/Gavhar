import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNumber,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { WebsiteImageSlot, WebsiteLeadStatus } from '@prisma/client';
import { UZ_PHONE } from '@/modules/clients/dto/client.dto';
import {
  MAX_FAQ,
  MAX_FEATURES,
  MAX_STATS,
  MAX_TESTIMONIALS,
  SERVICE_ICONS,
  type ServiceIcon,
} from '../website.content';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

/** Ikki tilli matn. `max` — har bir til uchun belgilar chegarasi. */
function localizedClass(max: number) {
  class LocalizedText {
    @Transform(trim)
    @IsString()
    @MaxLength(max)
    uz: string;

    @Transform(trim)
    @IsString()
    @MaxLength(max)
    ru: string;
  }
  return LocalizedText;
}

const Short = localizedClass(120);
const Medium = localizedClass(300);
const Long = localizedClass(2000);
const Answer = localizedClass(1000);
const Quote = localizedClass(800);
type Text = InstanceType<typeof Short>;

class HeroDto {
  @ValidateNested() @Type(() => Short) eyebrow: Text;
  @ValidateNested() @Type(() => Medium) title: Text;
  @ValidateNested() @Type(() => Medium) subtitle: Text;
}

class AboutDto {
  @ValidateNested() @Type(() => Short) title: Text;
  @ValidateNested() @Type(() => Long) text: Text;
}

class StatDto {
  @Transform(trim) @IsString() @MaxLength(20) value: string;
  @ValidateNested() @Type(() => Short) label: Text;
}

class FeatureDto {
  @IsIn([...SERVICE_ICONS]) icon: ServiceIcon;
  @ValidateNested() @Type(() => Short) title: Text;
  @ValidateNested() @Type(() => Medium) text: Text;
}

class TestimonialDto {
  @Transform(trim) @IsString() @MaxLength(60) name: string;
  @ValidateNested() @Type(() => Short) caption: Text;
  @ValidateNested() @Type(() => Quote) text: Text;
}

class FaqDto {
  @ValidateNested() @Type(() => Medium) question: Text;
  @ValidateNested() @Type(() => Answer) answer: Text;
}

class SectionsDto {
  @IsBoolean() packages: boolean;
  @IsBoolean() prices: boolean;
  @IsBoolean() gallery: boolean;
  @IsBoolean() booking: boolean;
  @IsBoolean() map: boolean;
  @IsBoolean() halls: boolean;
  @IsBoolean() calendar: boolean;
  @IsBoolean() testimonials: boolean;
  @IsBoolean() faq: boolean;
}

/** Faqat https havola yoki bo'sh satr (sayt ichida <a href> bo'lib chiqadi). */
const HTTPS_OR_EMPTY = /^(|https:\/\/[^\s<>"']{3,500})$/;

class GeoPointDto {
  @IsNumber({ allowNaN: false, allowInfinity: false }) @Min(-90) @Max(90) lat: number;
  @IsNumber({ allowNaN: false, allowInfinity: false }) @Min(-180) @Max(180) lng: number;
}

class ContactDto {
  @ValidateNested() @Type(() => Medium) address: Text;

  @Transform(trim)
  @Matches(HTTPS_OR_EMPTY, { message: 'Xarita havolasi https:// bilan boshlanishi kerak' })
  mapUrl: string;

  /** null — nuqta qo'yilmagan. */
  @IsOptional() @ValidateNested() @Type(() => GeoPointDto) location: GeoPointDto | null;

  @ValidateNested() @Type(() => Short) workingHours: Text;

  @Transform(trim)
  @Matches(HTTPS_OR_EMPTY, { message: 'Instagram havolasi https:// bilan boshlanishi kerak' })
  instagram: string;

  @Transform(trim)
  @Matches(HTTPS_OR_EMPTY, { message: 'Telegram havolasi https:// bilan boshlanishi kerak' })
  telegram: string;

  @Transform(trim)
  @ValidateIf((dto: ContactDto) => dto.email !== '')
  @IsEmail({}, { message: 'Email noto‘g‘ri' })
  @MaxLength(120)
  email: string;
}

class SeoDto {
  @ValidateNested() @Type(() => Short) title: Text;
  @ValidateNested() @Type(() => Medium) description: Text;
}

export class WebsiteContentDto {
  @ApiProperty() @ValidateNested() @Type(() => HeroDto) hero: HeroDto;
  @ApiProperty() @ValidateNested() @Type(() => AboutDto) about: AboutDto;

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayMaxSize(MAX_STATS)
  @ValidateNested({ each: true })
  @Type(() => StatDto)
  stats: StatDto[];

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayMaxSize(MAX_FEATURES)
  @ValidateNested({ each: true })
  @Type(() => FeatureDto)
  features: FeatureDto[];

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayMaxSize(MAX_TESTIMONIALS)
  @ValidateNested({ each: true })
  @Type(() => TestimonialDto)
  testimonials: TestimonialDto[];

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayMaxSize(MAX_FAQ)
  @ValidateNested({ each: true })
  @Type(() => FaqDto)
  faq: FaqDto[];

  @ApiProperty() @ValidateNested() @Type(() => SectionsDto) sections: SectionsDto;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  galleryAlbumIds: string[];

  @ApiProperty() @ValidateNested() @Type(() => ContactDto) contact: ContactDto;
  @ApiProperty() @ValidateNested() @Type(() => SeoDto) seo: SeoDto;
}

export class ImageSlotParamDto {
  @IsEnum(WebsiteImageSlot)
  slot: WebsiteImageSlot;
}

export class ReorderImagesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  ids: string[];
}

const normalizePhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value;

/** Saytdagi ochiq forma. `company` — botlar uchun tuzoq (odam uni ko'rmaydi). */
export class CreateLeadDto {
  @ApiProperty({ example: 'Anvar Karimov' })
  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Ismingizni yozing' })
  @MaxLength(80)
  fullName: string;

  @ApiProperty({ example: '+998901234567' })
  @Transform(normalizePhone)
  @Matches(UZ_PHONE, { message: 'Telefon +998XXXXXXXXX formatida bo‘lishi kerak' })
  phone: string;

  @ApiPropertyOptional({ example: '2027-05-20' })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Sana noto‘g‘ri' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Sana noto‘g‘ri' })
  eventDate?: string;

  @ApiPropertyOptional({ example: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  guestCount?: number;

  @ApiPropertyOptional()
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;

  @ApiPropertyOptional({ description: 'Bo‘sh qolishi kerak' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;
}

export class ListLeadsDto {
  @ApiPropertyOptional({ enum: WebsiteLeadStatus })
  @IsOptional()
  @IsEnum(WebsiteLeadStatus)
  status?: WebsiteLeadStatus;
}

export class UpdateLeadDto {
  @ApiPropertyOptional({ enum: WebsiteLeadStatus })
  @IsOptional()
  @IsIn(Object.values(WebsiteLeadStatus))
  status?: WebsiteLeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  note?: string;
}
