import { Prisma } from 'generated/prisma/client';
import { DateTime } from 'luxon';

/**
 * Nights are the midnights crossed in the sitter's timezone. A stay that
 * starts and ends on the same local day still counts as one.
 */
export function countNights(start: Date, end: Date, timezone: string): number {
  const firstDay = DateTime.fromJSDate(start, { zone: timezone }).startOf(
    'day',
  );
  const lastDay = DateTime.fromJSDate(end, { zone: timezone }).startOf('day');
  return Math.max(1, Math.round(lastDay.diff(firstDay, 'days').days));
}

/** Overnight types are charged per night. Every other type is charged per booking. */
export function bookingPrice(
  service: { serviceType: { overnight: boolean }; price: Prisma.Decimal },
  start: Date,
  end: Date,
  timezone: string,
): Prisma.Decimal {
  return service.serviceType.overnight
    ? service.price.mul(countNights(start, end, timezone))
    : service.price;
}
