import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateServiceTypeDto } from './dto/create-service-type.dto';
import { UpdateServiceTypeDto } from './dto/update-service-type.dto';

@Injectable()
export class ServiceTypesService {
  private readonly displayOrder = [
    { sortOrder: 'asc' },
    { name: 'asc' },
  ] satisfies Prisma.ServiceTypeOrderByWithRelationInput[];

  constructor(private readonly prisma: PrismaService) {}

  async findActive() {
    return this.prisma.serviceType.findMany({
      where: { isActive: true },
      orderBy: this.displayOrder,
    });
  }

  async findAll() {
    return this.prisma.serviceType.findMany({ orderBy: this.displayOrder });
  }

  async create(dto: CreateServiceTypeDto) {
    return this.prisma.serviceType.create({ data: dto });
  }

  /**
   * Deactivating a type hides its sitter services and stops new bookings.
   * The services and existing bookings are not changed, so reactivating the
   * type restores them.
   */
  async update(code: string, dto: UpdateServiceTypeDto) {
    return this.prisma.serviceType.update({ where: { code }, data: dto });
  }
}
