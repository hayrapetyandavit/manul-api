# Prisma

Gives every module access to the database and turns known database errors into HTTP responses. It has no routes.

## PrismaService

- The module is global: inject `PrismaService` without importing `PrismaModule`.
- It connects to `DATABASE_URL` through a `pg` pool when the app starts, and closes both on shutdown.
- Do not create another `PrismaClient` or `Pool`.

## PrismaClientExceptionFilter

Registered for the whole app in [`app.setup.ts`](../app.setup.ts).

| Prisma error | Response |
|---|---|
| `P2025`, record not found | 404 `Record not found` |
| `P2002`, unique value taken | 409 `A record with this value already exists` |
| Any other known error | 500 `Internal server error` |

Only the error code is logged. When a caller needs a clearer answer, catch the error in the service, as [`pets.service.ts`](../pets/pets.service.ts) does for `P2003`.

The filter does not handle Prisma validation errors, such as `null` for a required column. Nest returns those as 500, so DTOs must reject such values first.

## Related

- Schema and migrations: [`prisma/`](../../prisma) at the repository root
- Query and migration rules: [AGENTS.md, "Prisma patterns"](../../AGENTS.md#1-prisma-patterns)
