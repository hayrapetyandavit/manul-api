# Users

Lets signed-in users read, edit and delete their own account, and look up another user's profile. Accounts are created by the [auth](../auth/README.md) module.

## Routes

All routes require a JWT.

| Route | Purpose |
|---|---|
| `GET /users/me` | The caller's account, with pets, sitter profile, services and photo ids |
| `PATCH /users/me` | Changes `firstName` and `lastName`. No other field is accepted |
| `DELETE /users/me` | Deletes the caller's account (soft delete) |
| `GET /users/:id` | Another active user's public profile |

## Rules

- `GET /users/me` includes sitter services whose type was deactivated. `GET /users/:id` leaves them out.
- `GET /users/:id` returns id, name, picture and sitter profile, never email or pets. Unlike the public sitter listings, it includes the full surname. Deleted and inactive users get 404.
- Deleting sets `isActive: false` and `deletedAt`; the row and its related records stay. The user's tokens stop working at once, they disappear from sitter search, and they cannot sign in again.
- Deleting an account does not cancel its bookings.

## Related

- Data: `User`
- Uses the shared selections from [service-types](../service-types/README.md) and [photos](../photos/README.md)
