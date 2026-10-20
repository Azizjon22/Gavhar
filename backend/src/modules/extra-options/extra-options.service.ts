import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import { money, moneyString } from '@/common/utils/money.util';
import { PrismaService } from '@/infrastructure/prisma/prisma.service';
import { AuditService } from '@/modules/audit/audit.service';
import { CreateExtraOptionDto, UpdateExtraOptionDto } from './dto/extra-option.dto';

const SELECT = {
  id: true,
  name: true,
  defaultPrice: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ExtraOptionSelect;

type OptionRecord = Prisma.ExtraOptionGetPayload<{ select: typeof SELECT }>;

const notFound = () =>
  AppException.notFound('EXTRA_OPTION_NOT_FOUND', 'Qo‘shimcha opsiya topilmadi');

const view = (option: OptionRecord) => ({
  id: option.id,
  name: option.name,
  defaultPrice: option.defaultPrice === null ? null : moneyString(option.defaultPrice),
  sortOrder: option.sortOrder,
  createdAt: option.createdAt,
  updatedAt: option.updatedAt,
});

@Injectable()
export class ExtraOptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const options = await this.prisma.extraOption.findMany({
      where: { deletedAt: null },
      select: SELECT,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return options.map(view);
  }

  async create(dto: CreateExtraOptionDto) {
    await this.assertNameFree(dto.name);
    const last = await this.prisma.extraOption.aggregate({
      where: { deletedAt: null },
      _max: { sortOrder: true },
    });
    const created = await this.prisma.extraOption.create({
      data: {
        name: dto.name,
        defaultPrice:
          dto.defaultPrice === undefined || dto.defaultPrice === null || dto.defaultPrice === ''
            ? null
            : money(dto.defaultPrice),
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
      select: SELECT,
    });
    await this.audit.log({
      action: 'extra_option.create',
      resource: 'extra_option',
      resourceId: created.id,
      after: { name: created.name, defaultPrice: view(created).defaultPrice },
    });
    return view(created);
  }

  async update(id: string, dto: UpdateExtraOptionDto) {
    const before = await this.findOne(id);
    if (dto.name !== undefined && dto.name !== before.name) await this.assertNameFree(dto.name, id);
    const updated = await this.prisma.extraOption.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.defaultPrice !== undefined && {
          defaultPrice:
            dto.defaultPrice === null || dto.defaultPrice === '' ? null : money(dto.defaultPrice),
        }),
      },
      select: SELECT,
    });
    await this.audit.log({
      action: 'extra_option.update',
      resource: 'extra_option',
      resourceId: id,
      before: { name: before.name, defaultPrice: before.defaultPrice },
      after: { name: updated.name, defaultPrice: view(updated).defaultPrice },
    });
    return view(updated);
  }

  async remove(id: string): Promise<void> {
    const before = await this.findOne(id);
    await this.prisma.extraOption.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      action: 'extra_option.delete',
      resource: 'extra_option',
      resourceId: id,
      before: { name: before.name },
    });
  }

  private async findOne(id: string) {
    const option = await this.prisma.extraOption.findFirst({
      where: { id, deletedAt: null },
      select: SELECT,
    });
    if (!option) throw notFound();
    return view(option);
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const taken = await this.prisma.extraOption.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        deletedAt: null,
        ...(exceptId && { id: { not: exceptId } }),
      },
      select: { id: true },
    });
    if (taken) {
      throw AppException.conflict('EXTRA_OPTION_NAME_TAKEN', 'Bu nomdagi opsiya allaqachon bor');
    }
  }
}
