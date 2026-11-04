import { Module } from '@nestjs/common';
import { TelegramModule } from '@/modules/telegram/telegram.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [TelegramModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
