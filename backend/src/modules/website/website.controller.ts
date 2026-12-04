import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { RateLimit } from '@/common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '@/common/guards/rate-limit.guard';
import { MAX_IMAGE_BYTES } from '@/infrastructure/storage/image-processor';
import {
  CreateLeadDto,
  ImageSlotParamDto,
  ListLeadsDto,
  ReorderImagesDto,
  UpdateLeadDto,
  WebsiteContentDto,
} from './dto/website.dto';
import { WebsiteService } from './website.service';

@ApiTags('Veb-sayt')
@ApiBearerAuth()
@Controller('website')
export class WebsiteController {
  constructor(private readonly website: WebsiteService) {}

  @Get()
  @Permissions('website:read')
  @ApiOperation({ summary: 'Sayt sozlamalari, rasmlari va yangi so‘rovlar soni' })
  overview() {
    return this.website.overview();
  }

  @Put('content')
  @Permissions('website:update')
  @ApiOperation({ summary: 'Sayt matnlari, bo‘limlari, aloqa va SEO' })
  updateContent(@Body() dto: WebsiteContentDto) {
    return this.website.updateContent(dto);
  }

  @Post('images/:slot')
  @Permissions('website:update')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Rasm qo‘shish (HERO — bosh ekran, ABOUT — biz haqimizda)' })
  addImage(@Param() { slot }: ImageSlotParamDto, @UploadedFile() file?: Express.Multer.File) {
    return this.website.addImage(slot, file);
  }

  @Put('images/:slot/order')
  @Permissions('website:update')
  @ApiOperation({ summary: 'Rasmlar tartibi' })
  reorderImages(@Param() { slot }: ImageSlotParamDto, @Body() dto: ReorderImagesDto) {
    return this.website.reorderImages(slot, dto.ids);
  }

  @Delete('images/:id')
  @Permissions('website:update')
  @ApiOperation({ summary: 'Rasmni o‘chirish' })
  removeImage(@Param('id', ParseUUIDPipe) id: string) {
    return this.website.removeImage(id);
  }

  @Get('leads')
  @Permissions('website:read')
  @ApiOperation({ summary: 'Saytdan kelgan bron so‘rovlari' })
  listLeads(@Query() query: ListLeadsDto) {
    return this.website.listLeads(query);
  }

  @Patch('leads/:id')
  @Permissions('website:update')
  @ApiOperation({ summary: 'So‘rov holati yoki izohi' })
  updateLead(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeadDto) {
    return this.website.updateLead(id, dto);
  }

  @Delete('leads/:id')
  @Permissions('website:update')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'So‘rovni o‘chirish' })
  async removeLead(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.website.removeLead(id);
  }
}

/** gavhar.uz uchun ochiq API — login so'ramaydi. */
@ApiTags('Ochiq sayt')
@Public()
@UseGuards(RateLimitGuard)
@Controller('public')
export class PublicSiteController {
  constructor(private readonly website: WebsiteService) {}

  @Get('site')
  @RateLimit({ name: 'public-site', limit: 120, windowSeconds: 60 })
  @ApiOperation({ summary: 'Sayt mazmuni: matnlar, rasmlar, paketlar, galereya' })
  site() {
    return this.website.publicSite();
  }

  @Post('leads')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ name: 'public-lead', limit: 5, windowSeconds: 600 })
  @ApiOperation({ summary: 'Bron so‘rovi qoldirish' })
  createLead(@Body() dto: CreateLeadDto) {
    return this.website.createLead(dto);
  }
}
