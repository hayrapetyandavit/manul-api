import { BookingStatus } from 'generated/prisma/enums';
import { BookingParty } from './booking-status.transitions';

export type BookingEventPayloads = {
  'booking.created': { bookingId: number };
  'booking.accepted': { bookingId: number };
  'booking.declined': { bookingId: number };
  /** The booking itself does not record which side cancelled it. */
  'booking.cancelled': { bookingId: number; cancelledBy: BookingParty };
};

export type BookingTopic = keyof BookingEventPayloads;

export type BookingEvent = {
  [T in BookingTopic]: { topic: T; payload: BookingEventPayloads[T] };
}[BookingTopic];

/** The event a status change publishes, or `null` when it publishes none. */
export function bookingStatusEvent(
  bookingId: number,
  status: BookingStatus | undefined,
  party: BookingParty,
): BookingEvent | null {
  switch (status) {
    case BookingStatus.ACCEPTED:
      return { topic: 'booking.accepted', payload: { bookingId } };
    case BookingStatus.DECLINED:
      return { topic: 'booking.declined', payload: { bookingId } };
    case BookingStatus.CANCELLED:
      return {
        topic: 'booking.cancelled',
        payload: { bookingId, cancelledBy: party },
      };
    default:
      return null;
  }
}
