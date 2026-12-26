import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BookingsService } from 'src/bookings/bookings.service';

@Injectable()
export class BookingsCron {
  private readonly logger = new Logger(BookingsCron.name);

  constructor(private readonly bookings: BookingsService) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'bookings_complete_ended' })
  async completeEnded() {
    const count = await this.bookings.completeEnded();

    if (count > 0) {
      this.logger.log(`Completed ${count} ended booking(s)`);
    }
  }

  @Cron(CronExpression.EVERY_MINUTE, { name: 'bookings_expire_unanswered' })
  async expireUnanswered() {
    const count = await this.bookings.expireUnanswered();

    if (count > 0) {
      this.logger.log(`Expired ${count} unanswered request(s)`);
    }
  }
}
