import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { BookingsService } from 'src/bookings/bookings.service';
import { BookingsCron } from './bookings.cron';

describe('BookingsCron', () => {
  it('registers a job that completes ended bookings', async () => {
    const bookings = { completeEnded: jest.fn().mockResolvedValue(2) };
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
      .getCronJob('bookings_complete_ended');
    expect(job.isActive).toBe(true);

    await job.fireOnTick();
    expect(bookings.completeEnded).toHaveBeenCalledTimes(1);

    await moduleRef.close();
  });
});
