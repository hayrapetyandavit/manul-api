import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BookingsModule } from 'src/bookings/bookings.module';
import { BookingsCron } from './bookings.cron';
import { OutboxCron } from './outbox.cron';

@Module({
  imports: [ScheduleModule.forRoot(), BookingsModule],
  providers: [OutboxCron, BookingsCron],
})
export class SchedulerModule {}
