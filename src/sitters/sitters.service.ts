import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import {
  AvailabilityService,
  blockingBookingStatuses,
} from 'src/availability/availability.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ReviewsService } from 'src/reviews/reviews.service';
import {
  ownSitterServices,
  publicSitterServices,
} from 'src/service-types/sitter-services.include';
import { CreateSitterProfileDto } from './dto/create-sitter-profile.dto';
import { SearchSittersDto } from './dto/search-sitters.dto';
import { photoIds } from 'src/photos/photo.select';
import { UpdateSitterProfileDto } from './dto/update-sitter-profile.dto';

const ownSitterProfile = {
  sitterServices: ownSitterServices,
  photos: photoIds,
} satisfies Prisma.SitterProfileInclude;

/** Shown to anyone, signed in or not. */
const publicSitter = {
  id: true,
  firstName: true,
  lastName: true,
  picture: true,
  sitterProfile: {
    include: { sitterServices: publicSitterServices, photos: photoIds },
  },
} satisfies Prisma.UserSelect;

type VisitCounts = { completedVisits: number; repeatOwners: number };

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
  async findAll(userId: number | undefined, query: SearchSittersDto = {}) {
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
      select: publicSitter,
    });

    const matches =
      startTime && endTime
        ? await this.keepAvailable(
            sitters,
            new Date(startTime),
            new Date(endTime),
          )
        : sitters;

    return this.addTrackRecords(matches);
  }

  async findOne(userId: number) {
    const sitter = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
        deletedAt: null,
        isActive: true,
        sitterProfile: { isNot: null },
      },
      select: publicSitter,
    });
    const [listing] = await this.addTrackRecords([sitter]);
    return listing;
  }

  async findProfile(userId: number) {
    return this.prisma.sitterProfile.findUniqueOrThrow({
      where: { userId },
      include: ownSitterProfile,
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
        givesMedication: dto.givesMedication,
      },
      include: ownSitterProfile,
    });
  }

  async updateProfile(userId: number, dto: UpdateSitterProfileDto) {
    return this.prisma.sitterProfile.update({
      where: { userId },
      data: dto,
      include: ownSitterProfile,
    });
  }

  /**
   * Refused while bookings are open: deleting the profile detaches them, so
   * nobody could answer or complete them.
   */
  async deleteProfile(userId: number) {
    return this.prisma.$transaction(async (tx) => {
      // Booking requests lock the same row, so none can be added in between.
      const [profile] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "sitter_profiles" WHERE "userId" = ${userId} FOR UPDATE
      `;
      if (!profile) {
        throw new NotFoundException('Sitter profile not found');
      }

      const openBooking = await tx.booking.findFirst({
        where: {
          sitterProfileId: profile.id,
          status: { in: blockingBookingStatuses },
        },
        select: { id: true },
      });
      if (openBooking) {
        throw new ConflictException(
          'A sitter profile with pending or accepted bookings cannot be deleted',
        );
      }

      await tx.sitterService.deleteMany({
        where: { sitterProfileId: profile.id },
      });
      return tx.sitterProfile.delete({ where: { id: profile.id } });
    });
  }

  private async addTrackRecords<
    T extends { id: number; lastName?: string | null },
  >(sitters: T[]) {
    const ids = sitters.map((sitter) => sitter.id);
    const [reviews, visits] = await Promise.all([
      this.reviews.summarizeSitters(ids),
      this.countVisits(ids),
    ]);

    return sitters.map((sitter) => ({
      ...sitter,
      // Listings are open to visitors, so the surname stays an initial.
      lastName: sitter.lastName?.trim().charAt(0) || null,
      averageRating: reviews.get(sitter.id)?.averageRating ?? null,
      reviewCount: reviews.get(sitter.id)?.reviewCount ?? 0,
      latestComment: reviews.get(sitter.id)?.latestComment ?? null,
      completedVisits: visits.get(sitter.id)?.completedVisits ?? 0,
      repeatOwners: visits.get(sitter.id)?.repeatOwners ?? 0,
    }));
  }

  /** Raw SQL because Prisma cannot count groups per sitter. */
  private async countVisits(userIds: number[]) {
    if (userIds.length === 0) return new Map<number, VisitCounts>();

    const rows = await this.prisma.$queryRaw<
      (VisitCounts & { userId: number })[]
    >`
      SELECT "userId",
             SUM("visits")::int AS "completedVisits",
             (COUNT(*) FILTER (WHERE "visits" > 1))::int AS "repeatOwners"
      FROM (
        SELECT sp."userId", b."ownerId", COUNT(*) AS "visits"
        FROM "bookings" b
        JOIN "sitter_profiles" sp ON sp."id" = b."sitterProfileId"
        WHERE b."status" = 'COMPLETED' AND sp."userId" = ANY(${userIds})
        GROUP BY sp."userId", b."ownerId"
      ) AS owners
      GROUP BY "userId"
    `;

    return new Map<number, VisitCounts>(
      rows.map(({ userId, ...counts }) => [userId, counts]),
    );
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
