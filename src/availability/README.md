# Availability

Stores when a sitter works and calculates when they are free. Free time is calculated on every read and never stored.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /sitters/availability/weekly-hours` | JWT, sitter | The caller's weekly hours and timezone |
| `PUT /sitters/availability/weekly-hours` | JWT, sitter | Replaces all of the caller's weekly hours |
| `GET /sitters/availability/overrides` | JWT, sitter | The caller's overrides. Optional `from` (default now) and `to` |
| `POST /sitters/availability/overrides` | JWT, sitter | Adds an override |
| `DELETE /sitters/availability/overrides/:id` | JWT, sitter | Removes an override |
| `GET /sitters/:sitterProfileId/availability` | Public | Free time for one service. Requires `from`, `to` and `sitterServiceId` |

The public route takes a sitter **profile** id, not a user id.

## Data

**Weekly hours** (`WeeklyAvailability`) are windows of `{ weekday, startMinute, endMinute }` in the sitter's timezone.

- `weekday` runs from 1 (Monday) to 7 (Sunday). Minutes count from midnight, 0 to 1440.
- A day can have several windows. They must not overlap (400), but may touch.
- `PUT` with an empty list removes all hours.

**Overrides** (`AvailabilityOverride`) are one-off exceptions with absolute start and end times, and apply to every service. The end must be after both the start and now.

- `BLOCK` removes time.
- `OPEN` adds time outside the weekly hours.

## How free time is calculated

1. Start with the time that is open:
   - Overnight types: all of it.
   - No weekly hours saved: all of it.
   - Otherwise: weekly hours plus `OPEN` overrides. A weekday with no window is closed.
2. Remove `BLOCK` overrides, which always win.
3. Remove `PENDING` and `ACCEPTED` bookings.

A visit fits only if one free range covers all of it.

When clocks go forward, a window edge that falls in the missing hour moves to the first real moment after it. When they go back, the first occurrence of the repeated hour is used.

The rules are in [`availability-rules.ts`](availability-rules.ts), which does not touch the database.

## Public free time

- The response is `{ timezone, intervals }`, with times in UTC.
- A request covers at most 31 days, and time already past is left out.
- An inactive service type, a deleted sitter, or a service of another sitter gets 404.

## What other modules use

| Method | Used by | Purpose |
|---|---|---|
| `assertAvailable` | [bookings](../bookings/README.md) | Throws 409 when the sitter is not available. It does **not** check bookings, which the caller does under a lock |
| `findFreeProfiles` | [sitters](../sitters/README.md) | Which sitters are free for a visit, daytime and overnight separately. Includes bookings |
| `blockingBookingStatuses` | [bookings](../bookings/README.md) | The statuses that occupy a sitter |

Changing hours or adding a `BLOCK` does not affect bookings that already exist.
