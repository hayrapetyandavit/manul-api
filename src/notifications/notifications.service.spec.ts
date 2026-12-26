import { BookingEvent } from 'src/bookings/booking-events.types';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const user = (id: number, firstName: string) => ({
    id,
    email: `${id}@example.com`,
    firstName,
    isActive: true,
    deletedAt: null as Date | null,
  });
  const booking = {
    id: 5,
    startTime: new Date('2027-01-01T06:00:00Z'),
    endTime: new Date('2027-01-01T08:00:00Z'),
    owner: user(1, 'Olga'),
    pet: { name: 'Milo' },
    sitterProfile: { timezone: 'Asia/Yerevan', user: user(2, 'Sam') },
    sitterService: { serviceType: { name: 'Walking' } },
  };

  function forEvent(event: BookingEvent, stored: unknown = booking) {
    const prisma = {
      booking: { findUnique: jest.fn().mockResolvedValue(stored) },
    };
    return new NotificationsService(
      prisma as unknown as PrismaService,
    ).forBookingEvent(event);
  }

  it.each<[BookingEvent, string, string]>([
    [{ topic: 'booking.created', payload: { bookingId: 5 } }, 'sitter', 'Olga'],
    [{ topic: 'booking.accepted', payload: { bookingId: 5 } }, 'owner', 'Sam'],
    [{ topic: 'booking.declined', payload: { bookingId: 5 } }, 'owner', 'Sam'],
    [
      {
        topic: 'booking.cancelled',
        payload: { bookingId: 5, cancelledBy: 'owner' },
      },
      'sitter',
      'Olga',
    ],
    [
      {
        topic: 'booking.cancelled',
        payload: { bookingId: 5, cancelledBy: 'sitter' },
      },
      'owner',
      'Sam',
    ],
  ])('sends %j to the %s', async (event, party, otherPartyName) => {
    const userId = party === 'owner' ? 1 : 2;

    expect(await forEvent(event)).toMatchObject({
      topic: event.topic,
      recipient: { userId, email: `${userId}@example.com`, party },
      otherPartyName,
      booking: {
        petName: 'Milo',
        serviceName: 'Walking',
        timezone: 'Asia/Yerevan',
      },
    });
  });

  const accepted: BookingEvent = {
    topic: 'booking.accepted',
    payload: { bookingId: 5 },
  };

  it.each([
    ['the booking is gone', null],
    [
      'the request is open',
      { ...booking, sitterProfile: null, sitterService: null },
    ],
    [
      'the recipient is deleted',
      { ...booking, owner: { ...booking.owner, deletedAt: new Date() } },
    ],
    [
      'the recipient is inactive',
      { ...booking, owner: { ...booking.owner, isActive: false } },
    ],
  ])('tells nobody when %s', async (_, stored) => {
    expect(await forEvent(accepted, stored)).toBeNull();
  });
});
