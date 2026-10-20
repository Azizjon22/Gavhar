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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CreateExtraOptionDto, UpdateExtraOptionDto } from './dto/extra-option.dto';
import { ExtraOptionsService } from './extra-options.service';

@ApiTags("Qo'shimcha opsiyalar")
@ApiBearerAuth()
@Controller('extra-options')
export class ExtraOptionsController {
  constructor(private readonly extras: ExtraOptionsService) {}

  @Get()
  @Permissions('events:read')
  @ApiOperation({ summary: "Qo'shimcha opsiyalar katalogi" })
  list() {
    return this.extras.list();
  }

  @Post()
  @Permissions('events:update')
  @ApiOperation({ summary: 'Yangi opsiya' })
  create(@Body() dto: CreateExtraOptionDto) {
    return this.extras.create(dto);
  }

  @Patch(':id')
  @Permissions('events:update')
  @ApiOperation({ summary: "Opsiyani o'zgartirish" })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExtraOptionDto) {
    return this.extras.update(id, dto);
  }

  @Delete(':id')
  @Permissions('events:update')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Opsiyani o'chirish" })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.extras.remove(id);
  }
}
