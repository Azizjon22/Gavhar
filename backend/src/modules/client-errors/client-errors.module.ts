import { Module } from '@nestjs/common';
import { ClientErrorsController } from './client-errors.controller';

/** Frontend xatolarини qabul qiladi. ErrorReporterService global ReportingModule'дан keladi. */
@Module({
  controllers: [ClientErrorsController],
})
export class ClientErrorsModule {}
