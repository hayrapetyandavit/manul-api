# Sitters

Manages sitter profiles and the services they offer, and lets anyone search for a sitter.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /sitters` | Public | Searches sitters. Leaves out a signed-in caller |
| `GET /sitters/by-user/:userId` | Public | One sitter, by **user** id |
| `GET /sitters/profile` | JWT | The caller's profile, services and photo ids |
| `POST /sitters/profile` | JWT | Creates the caller's profile |
| `PATCH /sitters/profile` | JWT | Changes the caller's profile |
| `DELETE /sitters/profile` | JWT | Deletes the caller's profile |
| `GET /sitters/services` | JWT | The caller's services |
| `GET /sitters/services/:id` | JWT | One of the caller's services |
| `POST /sitters/services` | JWT | Adds a service |
| `PATCH /sitters/services/:id` | JWT | Changes a service |
| `DELETE /sitters/services/:id` | JWT | Deletes a service |

Other `/sitters` routes belong to [availability](../availability/README.md) and [photos](../photos/README.md).

## Search

| Query | Rule |
|---|---|
| `city` | Optional, up to 100 characters. Matches part of the city, ignoring case |
| `startTime`, `endTime` | Optional, but sent together. Same limits as a new [booking](../bookings/README.md) |

With visit times, each sitter lists only the services free for the whole visit, and sitters with none are left out. Without them, a sitter with no services is still listed.

Listings add:

| Field | Meaning |
|---|---|
| `averageRating`, `reviewCount`, `latestComment` | From reviews owners left for this sitter |
| `completedVisits` | Number of `COMPLETED` bookings |
| `repeatOwners` | Owners with more than one completed booking |

These are calculated when read. Listings never include an email, and the surname is cut to its initial.

## Profile

A user has at most one profile; creating a second gets 409.

| Field | Rule |
|---|---|
| `timezone` | Required IANA timezone. Weekly hours and overnight prices depend on it |
| `description` | Optional |
| `experienceYears` | Optional whole number, 0 or more |
| `city` | Optional, up to 100 characters |
| `givesMedication` | Optional, default `false` |

## Services

A profile has at most one service per type; a duplicate gets 409.

| Field | Rule |
|---|---|
| `type` | Code of an active [service type](../service-types/README.md); otherwise 400 |
| `petTypes` | List of `PetType` values the sitter accepts |
| `price` | Above 0. Per night for overnight types, otherwise per booking. Returned as a string |
| `durationMin` | Optional whole number, 15 or more. Informational: bookings do not enforce it |
| `description` | Optional, up to 500 characters |

- A service whose type was deactivated stays visible to its sitter, who can edit or delete it, but is hidden from everyone else.
- Changing a price does not change existing bookings.
- Deleting a service keeps its bookings and their price, but they no longer show which service was booked.

## Known limitations

- Deleting a profile that still has services fails with 500. Delete the services first.
- Deleting a profile detaches its bookings, open ones included: the sitter can no longer see or answer them, and reviews of the sitter are no longer linked to them.
- `GET /sitters/services/:id` returns 200 with an empty body, not 404, when the service is missing or belongs to someone else.
- `petTypes: []` is accepted, but such a service cannot be booked.

## Related

- Data: `SitterProfile`, `SitterService`
- Uses [availability](../availability/README.md) for search by time and [reviews](../reviews/README.md) for ratings
