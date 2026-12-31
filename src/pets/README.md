# Pets

Stores the pets an owner books care for.

## Routes

All routes require a JWT and reach only the caller's own pets. Another owner's pet gets 404.

| Route | Purpose |
|---|---|
| `POST /pets` | Adds a pet |
| `GET /pets/:id` | One pet, with its owner and photo id |
| `PATCH /pets/:id` | Changes any of the fields below |
| `DELETE /pets/:id` | Deletes a pet and its photo |

There is no list route: `GET /users/me` returns the caller's pets. Pet photos are handled by the [photos](../photos/README.md) module.

## Fields

| Field | Rule |
|---|---|
| `name`, `breed` | Required, up to 100 characters |
| `type` | `DOG`, `CAT`, `BIRD`, `OTHER` |
| `birthDate` | Required, full ISO date and time (see "Known limitations"). Only the date is stored |
| `coat` | `SHORT`, `MEDIUM`, `LONG` |
| `weightKg` | Required, 0 or more, up to 2 decimal places. Returned as a string |
| `generalHealth` | `HEALTHY`, `NORMAL`, `NEEDS_ADDITIONAL_CARE` |
| `temperament` | `PASSIVE`, `ENERGETIC`, `ASSERTIVE`, `PASSIVE_AGGRESSIVE`, `AGGRESSIVE` |
| `gender` | `MALE`, `FEMALE` |
| `neuteredSpayed` | Required boolean |
| `description` | Optional, up to 2000 characters |
| `vetName`, `vetPhone`, `vetAddress` | Optional, up to 200, 50 and 500 characters |

## Rules

- A pet with any booking, whatever its status, cannot be deleted (409).
- `type` decides which sitter services can be booked for the pet.
- Both parties to a booking see the whole pet record, including the vet's details.

## Known limitations

- A date without a time, such as `2020-01-15`, passes validation but fails with 500. Send `2020-01-15T00:00:00.000Z`.

## Related

- Data: `Pet`
- Used by [bookings](../bookings/README.md)
