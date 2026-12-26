import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BookingsService } from 'src/bookings/bookings.service';

@Injectable()
export class BookingsCron {
  private readonly logger = new Logger(BookingsCron.name);

  constructor(private readonly bookings: BookingsService) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'bookings_update_statuses' })
  async updateStatuses() {
    const completed = await this.bookings.completeEnded();
    const expired = await this.bookings.expireUnanswered();

    if (completed > 0 || expired > 0) {
      this.logger.log(`Bookings completed: ${completed}, expired: ${expired}`);
    }
  }
}
