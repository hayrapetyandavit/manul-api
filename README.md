# manul-api

Backend REST API for the **Manul Pro** pet-sitting marketplace — connecting pet owners with sitters for walking, daycare, home visits, and overnight stays.

## Tech Stack

- **NestJS** + TypeScript
- **PostgreSQL** + Prisma ORM
- **Google OAuth 2.0** → JWT authentication
- **Docker** (local Postgres)

## Getting Started

```bash
# 1. Start Postgres
pnpm docker:up

# 2. Install dependencies
pnpm install

# 3. Apply migrations & generate Prisma client
pnpm prisma:migrate
pnpm prisma:generate

# 4. Start dev server
pnpm start:dev   # → http://localhost:3000
```

Copy `.env.example` to `.env` and fill in your values before running.

## End-to-end tests

`pnpm test:e2e` boots the real Nest application (helmet, validation, and the Prisma exception filter) and talks to PostgreSQL through supertest. It refuses to run unless the database name contains `test`.

With local Docker Postgres already defined in `.env`, the suite derives a `<name>_test` database from `DATABASE_URL`. To pin the settings yourself, copy `.env.test.example` to `.env.test`. Google OAuth is not exercised past the redirect to Google; protected routes use JWTs signed with `JWT_SECRET`.

```bash
pnpm docker:up
pnpm test:e2e
```

## Deploying to Railway

Railway builds the `Dockerfile` at the repository root. On start, `docker-entrypoint.sh` applies pending migrations and then runs the API.

1. Add a PostgreSQL service, then a service from this repository.
2. Generate a domain for the API under **Settings → Networking**.
3. Set these variables on the API service. Railway sets `PORT` itself.

| Variable | Value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
| `JWT_SECRET` | A long random string, for example from `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Optional login lifetime, default `7d` |
| `CLIENT_ID`, `CLIENT_SECRET` | Google OAuth client |
| `REDIRECT_URI` | `https://<api-domain>/auth/google/redirect`, also added to the Google OAuth client |
| `FRONTEND_URL` | Frontend URL |
| `ALLOWED_ORIGINS` | Frontend origins, comma-separated, without a trailing slash |

4. Set the healthcheck path to `/` and the draining time to 10 seconds.
5. Leave the build and start commands empty. A custom start command replaces the entrypoint, so migrations would not run.
6. Turn on backups in the PostgreSQL service.

## API Overview

Most routes require a `Bearer <JWT>` token. Signing in, browsing sitters and loading photos do not; `AGENTS.md` lists which routes are public.

| Resource | Endpoints |
|---|---|
| Auth | `GET /auth/google`, `GET /auth/google/redirect` |
| Sitters | `GET /sitters` (optional `city`, `startTime` + `endTime`), `GET /sitters/by-user/:userId`, `GET/POST/PATCH/DELETE /sitters/profile`, `POST/DELETE /sitters/profile/photos` |
| Sitter Services | `POST/PATCH/DELETE /sitters/services` |
| Service Types | `GET /service-types`; admins: `GET /service-types/all`, `POST /service-types`, `PATCH /service-types/:code` |
| Bookings | `POST /bookings`, `GET /bookings`, `PATCH /bookings/:id` |
| Pets | `GET/POST/PATCH/DELETE /pets`, `PUT/DELETE /pets/:id/photo` |
| Photos | `GET /photos/:id` |
| Reviews | `POST /reviews`, `GET /reviews/user/:userId`, `GET /reviews/sitter/:userId` |

## Modules

Each module has a README with its routes, rules and data.

| Module | Covers |
|---|---|
| [auth](src/auth/README.md) | Google sign-in, JWTs and guards |
| [users](src/users/README.md) | Accounts and user profiles |
| [pets](src/pets/README.md) | Owners' pets |
| [photos](src/photos/README.md) | Pet and sitter pictures |
| [sitters](src/sitters/README.md) | Sitter profiles, services and search |
| [service-types](src/service-types/README.md) | Services sitters can offer |
| [availability](src/availability/README.md) | Working hours and free time |
| [bookings](src/bookings/README.md) | Requests, prices and statuses |
| [reviews](src/reviews/README.md) | Ratings after a booking |
| [scheduler](src/scheduler/README.md) | Timed jobs |
| [prisma](src/prisma/README.md) | Database access and error mapping |

## Administrators

Administrators manage the sitter service types. No API route changes a role, so grant it in the database:

```sql
UPDATE "users" SET "role" = 'ADMIN' WHERE "email" = 'admin@example.com';
```

The role applies from the user's next request. Service types can be deactivated but not deleted. `AGENTS.md` describes how each change affects sitter services and bookings.

## Auth Flow

1. Redirect the user to `GET /auth/google`
2. After Google consent, the API issues a JWT and redirects to `FRONTEND_URL/auth/callback?token=<jwt>`
3. Include the token in all subsequent requests as `Authorization: Bearer <token>`

## Scripts

| Command | Purpose |
|---|---|
| `pnpm start:dev` | Dev server with hot-reload |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | End-to-end tests against a database whose name contains `test` |
| `pnpm test:e2e:db` | Create that database (if needed) and apply migrations |
| `pnpm lint` | Lint & auto-fix |
| `pnpm typecheck` | Type-check without building |
| `pnpm prisma:studio` | Open Prisma Studio (DB GUI) |
| `pnpm docker:up` | Start local Postgres |
