import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnOutboxMessage, OutboxHandlerContext } from '@nestjs/outbox';
import {
  BookingEvent,
  BookingEventPayloads,
  BookingTopic,
} from 'src/bookings/booking-events.types';
import { NotificationsService } from '../notifications.service';
import { bookingEmail } from './booking-email';
import { EmailSender } from './email-sender';

const topics: BookingTopic[] = [
  'booking.created',
  'booking.accepted',
  'booking.declined',
  'booking.cancelled',
];

/**
 * The email channel. Another channel is another handler like this one with its
 * own `consumer`: a failure in one is retried without repeating the others.
 */
@Injectable()
export class EmailNotificationsHandler {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly sender: EmailSender,
    private readonly config: ConfigService,
  ) {}

  @OnOutboxMessage(topics, { consumer: 'notifications-email' })
  async handle(
    payload: BookingEventPayloads[BookingTopic],
    { message, signal }: OutboxHandlerContext,
  ) {
    const notification = await this.notifications.forBookingEvent({
      topic: message.topic,
      payload,
    } as BookingEvent);

    if (!notification) {
      return;
    }

    const frontendUrl =
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173';

    await this.sender.send(
      {
        to: notification.recipient.email,
        ...bookingEmail(notification, frontendUrl),
      },
      { idempotencyKey: `${message.topic}/${message.id}`, signal },
    );
  }
}
