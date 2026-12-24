import { Injectable } from '@nestjs/common';
import { AvailabilityService } from 'src/availability/availability.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ReviewsService } from 'src/reviews/reviews.service';
import {
  ownSitterServices,
  publicSitterServices,
} from 'src/service-types/sitter-services.include';
import { CreateSitterProfileDto } from './dto/create-sitter-profile.dto';
import { SearchSittersDto } from './dto/search-sitters.dto';
import { UpdateSitterProfileDto } from './dto/update-sitter-profile.dto';

@Injectable()
export class SittersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly reviews: ReviewsService,
  ) {}

  /**
   * With visit times, each sitter lists only the services that can take the
   * whole visit, and sitters with none are left out.
   */
  async findAll(userId: number, query: SearchSittersDto = {}) {
    const { city, startTime, endTime } = query;
    const sitters = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        deletedAt: null,
        isActive: true,
        sitterProfile: city
          ? { city: { contains: city, mode: 'insensitive' } }
          : { isNot: null },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        picture: true,
        sitterProfile: { include: { sitterServices: publicSitterServices } },
      },
    });

    const matches =
      startTime && endTime
        ? await this.keepAvailable(
            sitters,
            new Date(startTime),
            new Date(endTime),
          )
        : sitters;

    const ratings = await this.reviews.summarizeForUsers(
      matches.map((sitter) => sitter.id),
    );

    return matches.map((sitter) => ({
      ...sitter,
      averageRating: ratings.get(sitter.id)?.averageRating ?? null,
      reviewCount: ratings.get(sitter.id)?.reviewCount ?? 0,
    }));
  }

  async findProfile(userId: number) {
    return this.prisma.sitterProfile.findUniqueOrThrow({
      where: { userId },
      include: { sitterServices: ownSitterServices },
    });
  }

  async createProfile(userId: number, dto: CreateSitterProfileDto) {
    return this.prisma.sitterProfile.create({
      data: {
        userId,
        description: dto.description,
        experienceYears: dto.experienceYears,
        timezone: dto.timezone,
        city: dto.city,
      },
      include: { sitterServices: ownSitterServices },
    });
  }

  async updateProfile(userId: number, dto: UpdateSitterProfileDto) {
    return this.prisma.sitterProfile.update({
      where: { userId },
      data: dto,
      include: { sitterServices: ownSitterServices },
    });
  }

  async deleteProfile(userId: number) {
    return this.prisma.sitterProfile.delete({
      where: { userId },
    });
  }

  private async keepAvailable<
    T extends {
      sitterProfile: {
        id: number;
        sitterServices: { serviceType: { overnight: boolean } }[];
      } | null;
    },
  >(sitters: T[], startTime: Date, endTime: Date) {
    const free = await this.availability.findFreeProfiles(
      sitters.flatMap(({ sitterProfile }) =>
        sitterProfile ? [sitterProfile.id] : [],
      ),
      startTime,
      endTime,
    );

    return sitters.flatMap((sitter) => {
      const profile = sitter.sitterProfile;
      if (!profile) return [];
      const sitterServices = profile.sitterServices.filter((service) =>
        service.serviceType.overnight
          ? free.overnight.has(profile.id)
          : free.daytime.has(profile.id),
      );
      return sitterServices.length > 0
        ? [{ ...sitter, sitterProfile: { ...profile, sitterServices } }]
        : [];
    });
  }
}
