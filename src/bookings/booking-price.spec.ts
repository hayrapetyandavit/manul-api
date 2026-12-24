import { Prisma, ServiceType } from 'generated/prisma/client';
import { bookingPrice, countNights } from './booking-price';

describe('booking price', () => {
  it.each([
    ['one night', '2026-11-02T18:00:00Z', '2026-11-03T09:00:00Z', 'UTC', 1],
    ['seven nights', '2026-11-02T18:00:00Z', '2026-11-09T18:00:00Z', 'UTC', 7],
    [
      'a same-day stay',
      '2026-11-02T01:00:00Z',
      '2026-11-02T09:00:00Z',
      'UTC',
      1,
    ],
    // 21:00Z is already the next day in Tbilisi, so only one midnight is left.
    [
      'the sitter’s timezone',
      '2026-11-02T21:00:00Z',
      '2026-11-04T09:00:00Z',
      'Asia/Tbilisi',
      1,
    ],
    // Clocks go back on 1 November, so these two local days last 49 hours.
    [
      'a clock change',
      '2026-10-31T16:00:00Z',
      '2026-11-02T17:00:00Z',
      'America/New_York',
      2,
    ],
  ])('counts %s', (_label, start, end, timezone, nights) => {
    expect(countNights(new Date(start), new Date(end), timezone)).toBe(nights);
  });

  const start = new Date('2026-11-02T18:00:00Z');
  const end = new Date('2026-11-05T09:00:00Z');

  it('charges overnight stays per night', () => {
    const service = {
      type: ServiceType.OVERNIGHT,
      price: new Prisma.Decimal('45.10'),
    };
    expect(bookingPrice(service, start, end, 'UTC').toFixed(2)).toBe('135.30');
  });

  it.each([ServiceType.WALKING, ServiceType.DAYCARE, ServiceType.HOME_VISIT])(
    'charges %s once per booking',
    (type) => {
      const service = { type, price: new Prisma.Decimal(20) };
      expect(bookingPrice(service, start, end, 'UTC').toNumber()).toBe(20);
    },
  );
});
