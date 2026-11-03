import { Global, Module } from '@nestjs/common';
import { ErrorReporterService } from './error-reporter.service';

/** Xato-xabarchi butun ilovaga bitta nusxada ochiq bo'lsin (filtr + controller ulashadi). */
@Global()
@Module({
  providers: [ErrorReporterService],
  exports: [ErrorReporterService],
})
export class ReportingModule {}
