import { Module } from '@nestjs/common';
import { ExtraOptionsController } from './extra-options.controller';
import { ExtraOptionsService } from './extra-options.service';

@Module({
  controllers: [ExtraOptionsController],
  providers: [ExtraOptionsService],
  exports: [ExtraOptionsService],
})
export class ExtraOptionsModule {}
