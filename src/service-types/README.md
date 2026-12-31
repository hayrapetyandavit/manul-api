# Service types

The list of services sitters can offer, such as walking or overnight stays. Administrators manage it.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /service-types` | Public | Active types |
| `GET /service-types/all` | JWT, admin | All types, including inactive ones |
| `POST /service-types` | JWT, admin | Creates a type |
| `PATCH /service-types/:code` | JWT, admin | Changes a type |

Both lists are ordered by `sortOrder`, then `name`. Other users get 403 on admin routes.

## Fields

| Field | Rule | Can change |
|---|---|---|
| `code` | Primary key. Starts with a letter; only `A-Z`, `0-9` and `_`; up to 50 characters | No |
| `name` | Required, unique, up to 60 characters | Yes |
| `description` | Optional, up to 200 characters | Yes |
| `overnight` | Required boolean | No |
| `sortOrder` | Required whole number, 0 to 10000 | Yes |
| `isActive` | `true` for a new type; cannot be sent on create | Yes |

A duplicate `code` or `name` gets 409.

## Rules

- `overnight` types are priced per night and ignore weekly hours and `OPEN` overrides.
- Do not branch on a `code` in the API. Use `overnight`.
- Types are never deleted. Deactivating one hides its sitter services and stops new bookings; existing bookings continue. Reactivating it restores the services unchanged.

[AGENTS.md, "Changing service types"](../../AGENTS.md#1-prisma-patterns) lists the effect of every change.

## Related

- Data: `ServiceType`, referenced by `SitterService.type`
- [`sitter-services.include.ts`](sitter-services.include.ts) defines which services are visible: `ownSitterServices` for the sitter, `publicSitterServices` for everyone else
