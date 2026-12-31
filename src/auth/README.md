# Auth

Signs users in with Google, issues JWTs, and provides the guards every other module uses.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /auth/google` | Public | Redirects to Google consent |
| `GET /auth/google/redirect` | Public | Google's callback. Redirects to `FRONTEND_URL/auth/callback?token=<jwt>` |

## Sign-in rules

- Users are matched by `googleId`. The first sign-in creates the user with their Google email, name and picture; later ones only refresh the picture.
- A Google account without an email gets 401, and so does an inactive or deleted user. Signing in does not restore a deleted account.

## Tokens

- The payload is `{ sub, email }`. Only `sub` is used to identify the user.
- Tokens last `JWT_EXPIRES_IN` (default `7d`). There is no refresh or logout route.
- `JwtStrategy` reads the user from the database on every request, so a role change or account deletion applies from the next one.

## What other modules use

| Export | Use |
|---|---|
| `JwtAuthGuard` | Requires a valid token |
| `OptionalJwtAuthGuard` | Allows requests without a token; an invalid token still gets 401 |
| `AdminGuard` | Place after `JwtAuthGuard`. Anyone but an `ADMIN` gets 403 |
| `@CurrentUser()` | The caller as `JwtUser`: `{ id, email, role }` |

The guards are in [`utils/Guards.ts`](utils/Guards.ts).

## Configuration

`JWT_SECRET`, `CLIENT_ID`, `CLIENT_SECRET` and `REDIRECT_URI` are required: the app does not start without them. `JWT_EXPIRES_IN` and `FRONTEND_URL` (default `http://localhost:5173`) are optional.

## Related

- Data: `User`
- Shared rules: [AGENTS.md, "Auth"](../../AGENTS.md#5-auth)
