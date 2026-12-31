# Bookings

Lets owners request care for a pet, and carries the request through to completion.

## Routes

All routes require a JWT.

| Route | Purpose |
|---|---|
| `POST /bookings` | Creates a request for one of the caller's pets |
| `GET /bookings` | The caller's bookings as owner or sitter, newest first |
| `PATCH /bookings/:id` | Changes the status or notes. Only the owner and the sitter can; anyone else gets 404 |

Responses include the owner's email and the whole pet record, so the sitter sees both, even while the request is pending.

## Creating a booking

| Field | Rule |
|---|---|
| `petId` | One of the caller's pets |
| `sitterProfileId`, `sitterServiceId` | Sent together or not at all |
| `startTime` | From now to six months ahead |
| `endTime` | After `startTime`, at most seven days later |
| `ownerNotes` | Optional |

For a request to a sitter:

1. The service must belong to that sitter, accept the pet's type, and have an active service type. The sitter must be active and not the caller. Otherwise 404.
2. The sitter must be [available](../availability/README.md) for the whole visit. Otherwise 409.
3. No other `PENDING` or `ACCEPTED` booking of the sitter may overlap. Otherwise 409. This check locks the sitter's profile row, so simultaneous requests cannot both succeed.

A request without a sitter is an open request with price 0. No route lists open requests for sitters or assigns one, so it can only be cancelled or expire.

## Price

The price is set at creation and does not change later. It is returned as a string.

- Overnight types: service price × nights. Nights are the midnights crossed in the sitter's timezone, at least one.
- Other types: the service price, once.

The rule is in [`booking-price.ts`](booking-price.ts). The portal previews the same total, so change both together.

## Status

| From | To | Who | When |
|---|---|---|---|
| `PENDING` | `ACCEPTED`, `DECLINED` | Sitter | Before the start |
| `PENDING` | `CANCELLED` | Owner | Before the start |
| `PENDING` | `EXPIRED` | [Scheduler](../scheduler/README.md) | From the start |
| `ACCEPTED` | `CANCELLED` | Owner or sitter | Before the start |
| `ACCEPTED` | `COMPLETED` | Sitter or scheduler | After the end |

All other statuses are final. A change that is not allowed gets 400. If the status changed while the request was being handled, the caller gets 404.

Transitions are defined in [`booking-status.transitions.ts`](booking-status.transitions.ts); the time limits are in `BookingsService.update`.

## Notes

- `ownerNotes`: only the owner, while `PENDING`.
- `sitterNotes`: only the sitter, while `PENDING` or `ACCEPTED`.

## Events

Creating a booking writes a `booking.created` message to the outbox in the same transaction. `BookingCreatedHandler` only logs it for now; no notification is sent.

The outbox is set up in [`app.module.ts`](../app.module.ts). `OUTBOX_RELAY=off` stops this instance from delivering messages.

## Related

- Data: `Booking`
- Exports `BookingsService` to the [scheduler](../scheduler/README.md)
- Completed bookings can be [reviewed](../reviews/README.md)
