import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Outbox } from '@nestjs/outbox';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { BookingStatus, Prisma } from 'generated/prisma/client';
import {
  BookingParty,
  validateStatusTransition,
} from './booking-status.transitions';
import { BookingEvent, bookingStatusEvent } from './booking-events.types';
import { bookingPrice } from './booking-price';
import { CreateBookingDto } from './dto/create-booking.dto';
import { DateTime } from 'luxon';
import {
  AvailabilityService,
  blockingBookingStatuses,
} from 'src/availability/availability.service';

@Injectable()
export class BookingsService {
  private readonly bookingInclude = {
    pet: true,
    sitterService: { include: { serviceType: true } },
    owner: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
    },
    sitterProfile: {
      select: {
        id: true,
        userId: true,
        user: { select: { firstName: true, lastName: true } },
      },
    },
  } satisfies Prisma.BookingInclude;

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: Outbox<Prisma.TransactionClient>,
    private readonly availability: AvailabilityService,
  ) {}

  async create(ownerId: number, createBookingDto: CreateBookingDto) {
    const {
      petId,
      sitterProfileId,
      sitterServiceId,
      startTime,
      endTime,
      ownerNotes,
    } = createBookingDto;

    const pet = await this.prisma.pet.findUniqueOrThrow({
      where: { id: petId, ownerId },
    });

    const start = new Date(startTime);
    const end = new Date(endTime);
    let price: Prisma.Decimal | undefined;

    if (sitterProfileId && sitterServiceId) {
      const service = await this.prisma.sitterService.findFirstOrThrow({
        where: {
          id: sitterServiceId,
          sitterProfileId,
          petTypes: { has: pet.type },
          serviceType: { isActive: true },
          sitterProfile: {
            userId: { not: ownerId },
            user: { isActive: true, deletedAt: null },
          },
        },
        include: {
          serviceType: { select: { overnight: true } },
          sitterProfile: { select: { timezone: true } },
        },
      });

      price = bookingPrice(service, start, end, service.sitterProfile.timezone);
      await this.availability.assertAvailable(
        sitterProfileId,
        service.serviceType.overnight,
        start,
        end,
      );
    }

    const booking = await this.prisma.$transaction(async (tx) => {
      if (sitterProfileId) {
        // Requests for the same sitter wait here, so each one sees the bookings
        // committed before it. Prisma Client has no row lock of its own.
        await tx.$queryRaw`SELECT "id" FROM "sitter_profiles" WHERE "id" = ${sitterProfileId} FOR UPDATE`;

        const overlap = await tx.booking.findFirst({
          where: {
            sitterProfileId,
            status: { in: blockingBookingStatuses },
            startTime: { lt: end },
            endTime: { gt: start },
          },
          select: { id: true },
        });

        if (overlap) {
          throw new ConflictException(
            'Sitter already has a booking in that time range',
          );
        }
      }

      const created = await tx.booking.create({
        data: {
          ownerId,
          petId,
          sitterProfileId,
          sitterServiceId,
          price,
          startTime: start,
          endTime: end,
          ownerNotes,
        },
        include: this.bookingInclude,
      });

      await this.addEvent(tx, {
        topic: 'booking.created',
        payload: { bookingId: created.id },
      });

      return created;
    });

    this.outbox.notify();
    return booking;
  }

  async findUserBookings(userId: number) {
    return this.prisma.booking.findMany({
      where: {
        OR: [{ ownerId: userId }, { sitterProfile: { userId } }],
      },
      include: this.bookingInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: number, userId: number, updateBookingDto: UpdateBookingDto) {
    const booking = await this.prisma.booking.findFirstOrThrow({
      where: {
        id,
        OR: [
          {
            ownerId: userId,
            NOT: { sitterProfile: { userId } },
          },
          {
            ownerId: { not: userId },
            sitterProfile: { userId },
          },
        ],
      },
    });

    const party: BookingParty = booking.ownerId === userId ? 'owner' : 'sitter';
    const { status, ownerNotes, sitterNotes } = updateBookingDto;

    if (
      status === undefined &&
      ownerNotes === undefined &&
      sitterNotes === undefined
    ) {
      throw new BadRequestException('No booking changes were provided');
    }

    const ownerNotesNotAllowed =
      ownerNotes !== undefined &&
      (party !== 'owner' || booking.status !== BookingStatus.PENDING);

    const sitterNotesNotAllowed =
      sitterNotes !== undefined &&
      (party !== 'sitter' ||
        (booking.status !== BookingStatus.PENDING &&
          booking.status !== BookingStatus.ACCEPTED));

    if (ownerNotesNotAllowed || sitterNotesNotAllowed) {
      throw new BadRequestException('Notes cannot be changed for this booking');
    }

    if (status) {
      validateStatusTransition(booking.status, status, party);

      if (
        status === BookingStatus.COMPLETED &&
        DateTime.now() < DateTime.fromJSDate(booking.endTime)
      ) {
        throw new BadRequestException(
          'Booking can be completed only after it ends',
        );
      }

      // Accepting, declining and cancelling only make sense before the start.
      if (
        status !== BookingStatus.COMPLETED &&
        DateTime.now() >= DateTime.fromJSDate(booking.startTime)
      ) {
        throw new BadRequestException(
          'Booking can be answered or cancelled only before it starts',
        );
      }
    }

    const event = bookingStatusEvent(id, status, party);

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.booking.update({
        where: {
          id,
          status: booking.status,
          ...(party === 'owner'
            ? { ownerId: userId }
            : { sitterProfile: { userId } }),
        },
        data: { status, ownerNotes, sitterNotes },
        include: this.bookingInclude,
      });

      if (event) {
        await this.addEvent(tx, event);
      }

      return result;
    });

    if (event) {
      this.outbox.notify();
    }

    return updated;
  }

  /** The key keeps the events of one booking in the order they happened. */
  private addEvent(tx: Prisma.TransactionClient, event: BookingEvent) {
    return this.outbox.add(tx, {
      ...event,
      key: `booking:${event.payload.bookingId}`,
    });
  }

  /**
   * Safe to run on several instances at once: the single update only matches
   * bookings that are still accepted, so repeated runs change nothing.
   */
  async completeEnded() {
    const { count } = await this.prisma.booking.updateMany({
      where: {
        status: BookingStatus.ACCEPTED,
        endTime: { lte: DateTime.now().toJSDate() },
      },
      data: { status: BookingStatus.COMPLETED },
    });

    return count;
  }

  /** Closes requests nobody answered in time. Safe to repeat, like `completeEnded`. */
  async expireUnanswered() {
    const { count } = await this.prisma.booking.updateMany({
      where: {
        status: BookingStatus.PENDING,
        startTime: { lte: DateTime.now().toJSDate() },
      },
      data: { status: BookingStatus.EXPIRED },
    });

    return count;
  }
}
