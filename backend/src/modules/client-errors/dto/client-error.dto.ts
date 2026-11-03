import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Frontend (brauzer) yuboradigan xato ma'lumoti. Barcha maydonlar cheklangan uzunlikда. */
export class ClientErrorDto {
  @IsString()
  @MaxLength(500)
  message!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  stack?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  userAgent?: string;
}
