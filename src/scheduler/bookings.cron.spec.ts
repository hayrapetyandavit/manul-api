import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { BookingsService } from 'src/bookings/bookings.service';
import { BookingsCron } from './bookings.cron';

describe('BookingsCron', () => {
  it('registers one job that completes and expires bookings', async () => {
    const bookings = {
      completeEnded: jest.fn().mockResolvedValue(2),
      expireUnanswered: jest.fn().mockResolvedValue(1),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        BookingsCron,
        { provide: BookingsService, useValue: bookings },
      ],
    }).compile();
    await moduleRef.init();

    const job = moduleRef
      .get(SchedulerRegistry)
      .getCronJob('bookings_update_statuses');
    expect(job.isActive).toBe(true);

    await job.fireOnTick();
    expect(bookings.completeEnded).toHaveBeenCalledTimes(1);
    expect(bookings.expireUnanswered).toHaveBeenCalledTimes(1);

    await moduleRef.close();
  });
});
