import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UZ_PHONE } from '@/modules/clients/dto/client.dto';

export class BrandNameDto {
  @ApiProperty({ example: 'Gavhar' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  name: string;
}

/** "+998 (95) 411-10-01" kabi yozuvlar "+998954111001" ga keltiriladi. */
const normalizePhones = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? (value as unknown[]).map((phone) =>
        typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : phone,
      )
    : value;

export class BrandPhonesDto {
  @ApiProperty({ example: ['+998954111001'], type: [String] })
  @Transform(normalizePhones)
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Matches(UZ_PHONE, { each: true, message: "Telefon +998XXXXXXXXX formatida bo'lishi kerak" })
  phones: string[];
}
