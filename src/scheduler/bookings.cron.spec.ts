import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { BookingsService } from 'src/bookings/bookings.service';
import { BookingsCron } from './bookings.cron';

describe('BookingsCron', () => {
  it.each([
    ['bookings_complete_ended', 'completeEnded'],
    ['bookings_expire_unanswered', 'expireUnanswered'],
  ] as const)('registers %s', async (name, method) => {
    const bookings = {
      completeEnded: jest.fn().mockResolvedValue(2),
      expireUnanswered: jest.fn().mockResolvedValue(2),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        BookingsCron,
        { provide: BookingsService, useValue: bookings },
      ],
    }).compile();
    await moduleRef.init();

    const job = moduleRef.get(SchedulerRegistry).getCronJob(name);
    expect(job.isActive).toBe(true);

    await job.fireOnTick();
    expect(bookings[method]).toHaveBeenCalledTimes(1);

    await moduleRef.close();
  });
});
