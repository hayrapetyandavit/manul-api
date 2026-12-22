import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateSitterProfileDto } from './dto/create-sitter-profile.dto';
import { UpdateSitterProfileDto } from './dto/update-sitter-profile.dto';

@Injectable()
export class SittersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: number) {
    return this.prisma.user.findMany({
      where: {
        id: { not: userId },
        deletedAt: null,
        isActive: true,
        sitterProfile: { isNot: null },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        picture: true,
        sitterProfile: { include: { sitterServices: true } },
      },
    });
  }

  async findProfile(userId: number) {
    return this.prisma.sitterProfile.findUniqueOrThrow({
      where: { userId },
      include: { sitterServices: true },
    });
  }

  async createProfile(userId: number, dto: CreateSitterProfileDto) {
    return this.prisma.sitterProfile.create({
      data: {
        userId,
        description: dto.description,
        experienceYears: dto.experienceYears,
        timezone: dto.timezone,
      },
      include: { sitterServices: true },
    });
  }

  async updateProfile(userId: number, dto: UpdateSitterProfileDto) {
    return this.prisma.sitterProfile.update({
      where: { userId },
      data: dto,
      include: { sitterServices: true },
    });
  }

  async deleteProfile(userId: number) {
    return this.prisma.sitterProfile.delete({
      where: { userId },
    });
  }
}
