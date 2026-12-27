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
  latestComment: string | null;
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

    return this.summarize(where);
  }

  /** Reviews owners left after a visit with this sitter. Open to visitors. */
  async findForSitter(userId: number) {
    return this.summarize({
      booking: { sitterProfile: { userId } },
      NOT: { reviewerId: userId },
    });
  }

  /**
   * The totals of `findForSitter` and the newest comment, for many sitters in
   * one query. Raw SQL because Prisma cannot group by a related record's column.
   */
  async summarizeSitters(userIds: number[]) {
    if (userIds.length === 0) {
      return new Map<number, RatingSummary>();
    }

    const rows = await this.prisma.$queryRaw<
      (RatingSummary & { userId: number })[]
    >`
      SELECT sp."userId",
             AVG(r."rating")::float8 AS "averageRating",
             COUNT(*)::int AS "reviewCount",
             (ARRAY_AGG(r."comment" ORDER BY r."createdAt" DESC)
               FILTER (WHERE r."comment" <> ''))[1] AS "latestComment"
      FROM "reviews" r
      JOIN "bookings" b ON b."id" = r."bookingId"
      JOIN "sitter_profiles" sp ON sp."id" = b."sitterProfileId"
      WHERE sp."userId" = ANY(${userIds}) AND r."reviewerId" <> sp."userId"
      GROUP BY sp."userId"
    `;

    return new Map<number, RatingSummary>(
      rows.map(({ userId, ...summary }) => [userId, summary]),
    );
  }

  private async summarize(where: Prisma.ReviewWhereInput) {
    const [reviews, aggregate] = await Promise.all([
      this.prisma.review.findMany({
        where,
        select: {
          ...reviewPublicSelect,
          booking: { select: { pet: { select: { name: true, breed: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: true,
      }),
    ]);

    return {
      reviews: reviews.map(({ booking, ...review }) => ({
        ...review,
        pet: booking.pet,
      })),
      averageRating: aggregate._avg.rating,
      reviewCount: aggregate._count,
    };
  }
}
