import { BookingTopic } from 'src/bookings/booking-events.types';
import { BookingParty } from 'src/bookings/booking-status.transitions';

/**
 * Who to tell about a booking event, and the facts to tell them. It knows
 * nothing about channels: each channel turns it into its own message.
 */
export type BookingNotification = {
  topic: BookingTopic;
  recipient: {
    userId: number;
    email: string;
    firstName: string | null;
    party: BookingParty;
  };
  /** First name of the other party, or `null` when unknown. */
  otherPartyName: string | null;
  booking: {
    id: number;
    petName: string;
    serviceName: string;
    startTime: Date;
    endTime: Date;
    /** The sitter's timezone. Owners do not have one of their own. */
    timezone: string;
  };
};
