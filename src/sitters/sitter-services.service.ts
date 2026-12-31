import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ownSitterServices } from 'src/service-types/sitter-services.include';
import { CreateSitterServiceDto } from './dto/create-sitter-service.dto';
import { UpdateSitterServiceDto } from './dto/update-sitter-service.dto';

@Injectable()
export class SitterServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllByUser(userId: number) {
    return this.prisma.sitterService.findMany({
      where: {
        sitterProfile: {
          userId,
        },
      },
      ...ownSitterServices,
    });
  }

  async findOneByUser(id: number, userId: number) {
    const service = await this.prisma.sitterService.findUnique({
      where: {
        id,
        sitterProfile: {
          userId,
        },
      },
      ...ownSitterServices,
    });

    if (!service) {
      throw new NotFoundException(`Sitter service #${id} not found`);
    }

    return service;
  }

  async create(userId: number, dto: CreateSitterServiceDto) {
    const profile = await this.prisma.sitterProfile.findUniqueOrThrow({
      where: { userId },
      select: { id: true },
    });
    await this.assertTypeCanBeOffered(dto.type);

    return this.prisma.sitterService.create({
      data: {
        sitterProfileId: profile.id,
        type: dto.type,
        petTypes: dto.petTypes,
        price: dto.price,
        durationMin: dto.durationMin,
        description: dto.description,
      },
      ...ownSitterServices,
    });
  }

  async update(id: number, userId: number, dto: UpdateSitterServiceDto) {
    // A service may keep a deactivated type, but cannot be switched to one.
    if (dto.type) {
      const current = await this.prisma.sitterService.findFirstOrThrow({
        where: { id, sitterProfile: { userId } },
        select: { type: true },
      });
      if (dto.type !== current.type) {
        await this.assertTypeCanBeOffered(dto.type);
      }
    }

    return this.prisma.sitterService.update({
      where: {
        id,
        sitterProfile: {
          userId,
        },
      },
      data: dto,
      ...ownSitterServices,
    });
  }

  async remove(id: number, userId: number) {
    return this.prisma.sitterService.delete({
      where: {
        id,
        sitterProfile: {
          userId,
        },
      },
    });
  }

  private async assertTypeCanBeOffered(code: string) {
    const type = await this.prisma.serviceType.findUnique({
      where: { code, isActive: true },
      select: { code: true },
    });
    if (!type) {
      throw new BadRequestException('Service type is not available');
    }
  }
}
