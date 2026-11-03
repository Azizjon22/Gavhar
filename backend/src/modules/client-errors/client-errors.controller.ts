import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '@/common/decorators/public.decorator';
import { ErrorReporterService } from '@/common/errors/error-reporter.service';
import { ClientErrorDto } from './dto/client-error.dto';

/**
 * Frontend (brauzer) kutilmagan xatoni shu yerга yuboradi — bu esa xato-xabarchi
 * botга «FRONTEND» belgisi bilan boradi. Ochiq endpoint: login sahifasidagi
 * xatolar ham ushlansin. Spamдан xizmatning o'zi (throttle) himoya qiladi.
 */
@ApiExcludeController()
@Public()
@Controller('client-errors')
export class ClientErrorsController {
  constructor(private readonly reporter: ErrorReporterService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  report(@Body() dto: ClientErrorDto): void {
    this.reporter.reportClient(dto);
  }
}
