import { Injectable } from '@nestjs/common';
import { BookingStatus, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

const reviewPublicSelect = {
  id: true,
  bookingId: true,
  rating: true,
  comment: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type RatingSummary = {
  averageRating: number;
  reviewCount: number;
};

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(reviewerId: number, createReviewDto: CreateReviewDto) {
    const { bookingId, rating, comment } = createReviewDto;

    await this.prisma.booking.findFirstOrThrow({
      where: {
        id: bookingId,
        status: BookingStatus.COMPLETED,
        sitterProfileId: { not: null },
        OR: [
          {
            ownerId: reviewerId,
            sitterProfile: { userId: { not: reviewerId } },
          },
          {
            sitterProfile: { userId: reviewerId },
            ownerId: { not: reviewerId },
          },
        ],
      },
    });

    return this.prisma.review.create({
      data: {
        bookingId,
        reviewerId,
        rating,
        comment,
      },
      select: reviewPublicSelect,
    });
  }

  async findForUser(userId: number) {
    const where: Prisma.ReviewWhereInput = {
      OR: [
        {
          booking: {
            ownerId: userId,
            sitterProfileId: { not: null },
          },
          NOT: { reviewerId: userId },
        },
        {
          booking: {
            sitterProfile: { userId },
          },
          NOT: { reviewerId: userId },
        },
      ],
    };

    const [reviews, aggregate] = await Promise.all([
      this.prisma.review.findMany({
        where,
        select: reviewPublicSelect,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: true,
      }),
    ]);

    return {
      reviews,
      averageRating: aggregate._avg.rating,
      reviewCount: aggregate._count,
    };
  }

  /**
   * The same totals as `findForUser`, for many users in one query. Raw SQL
   * because Prisma cannot group by a related record's column. The subject of a
   * review is whichever booking party did not write it.
   */
  async summarizeForUsers(userIds: number[]) {
    if (userIds.length === 0) {
      return new Map<number, RatingSummary>();
    }

    const rows = await this.prisma.$queryRaw<
      (RatingSummary & { userId: number })[]
    >`
      SELECT "userId",
             AVG("rating")::float8 AS "averageRating",
             COUNT(*)::int AS "reviewCount"
      FROM (
        SELECT r."rating",
               CASE WHEN r."reviewerId" = b."ownerId"
                    THEN sp."userId" ELSE b."ownerId" END AS "userId"
        FROM "reviews" r
        JOIN "bookings" b ON b."id" = r."bookingId"
        JOIN "sitter_profiles" sp ON sp."id" = b."sitterProfileId"
      ) AS received
      WHERE "userId" = ANY(${userIds})
      GROUP BY "userId"
    `;

    return new Map<number, RatingSummary>(
      rows.map(({ userId, averageRating, reviewCount }) => [
        userId,
        { averageRating, reviewCount },
      ]),
    );
  }
}
