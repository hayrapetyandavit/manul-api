import { Injectable } from '@nestjs/common';
import { BookingEvent } from 'src/bookings/booking-events.types';
import { BookingParty } from 'src/bookings/booking-status.transitions';
import { PrismaService } from 'src/prisma/prisma.service';
import { BookingNotification } from './notification.types';

/** Decides who hears about an event. Shared by every notification channel. */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns `null` when there is nobody to tell. */
  async forBookingEvent(
    event: BookingEvent,
  ): Promise<BookingNotification | null> {
    const userSelect = {
      id: true,
      email: true,
      firstName: true,
      isActive: true,
      deletedAt: true,
    };
    const booking = await this.prisma.booking.findUnique({
      where: { id: event.payload.bookingId },
      select: {
        id: true,
        startTime: true,
        endTime: true,
        owner: { select: userSelect },
        pet: { select: { name: true } },
        sitterProfile: {
          select: { timezone: true, user: { select: userSelect } },
        },
        sitterService: {
          select: { serviceType: { select: { name: true } } },
        },
      },
    });

    // An open request has no sitter, so there is no other party yet.
    if (!booking?.sitterProfile || !booking.sitterService) {
      return null;
    }

    const party = recipientParty(event);
    const sitter = booking.sitterProfile.user;
    const [recipient, other] =
      party === 'owner' ? [booking.owner, sitter] : [sitter, booking.owner];

    if (!recipient.isActive || recipient.deletedAt) {
      return null;
    }

    return {
      topic: event.topic,
      recipient: {
        userId: recipient.id,
        email: recipient.email,
        firstName: recipient.firstName,
        party,
      },
      otherPartyName: other.firstName,
      booking: {
        id: booking.id,
        petName: booking.pet.name,
        serviceName: booking.sitterService.serviceType.name,
        startTime: booking.startTime,
        endTime: booking.endTime,
        timezone: booking.sitterProfile.timezone,
      },
    };
  }
}

function recipientParty(event: BookingEvent): BookingParty {
  switch (event.topic) {
    case 'booking.created':
      return 'sitter';
    case 'booking.accepted':
    case 'booking.declined':
      return 'owner';
    case 'booking.cancelled':
      return event.payload.cancelledBy === 'owner' ? 'sitter' : 'owner';
  }
}
