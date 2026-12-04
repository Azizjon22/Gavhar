import { Module } from '@nestjs/common';
import { GalleryModule } from '@/modules/gallery/gallery.module';
import { HallsModule } from '@/modules/halls/halls.module';
import { MenuModule } from '@/modules/menu/menu.module';
import { TelegramModule } from '@/modules/telegram/telegram.module';
import { PublicSiteController, WebsiteController } from './website.controller';
import { WebsiteService } from './website.service';

@Module({
  imports: [MenuModule, GalleryModule, TelegramModule, HallsModule],
  controllers: [WebsiteController, PublicSiteController],
  providers: [WebsiteService],
})
export class WebsiteModule {}
