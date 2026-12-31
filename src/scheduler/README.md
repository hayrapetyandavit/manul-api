# Scheduler

Runs the API's timed jobs. It has no routes.

| Job | When | What it does |
|---|---|---|
| `bookings_update_statuses` | Every minute | Moves `ACCEPTED` bookings past their end to `COMPLETED`, and `PENDING` ones past their start to `EXPIRED` |
| `outbox_inbox_prune` | Daily at 03:00, server time | Removes outbox inbox records older than 30 days |

## Rules

- Every API instance runs every job, so a job must be safe to run several times at once. The booking job uses one conditional update per change, so repeated runs change nothing.
- Keep business logic in the feature module. The booking rules are `completeEnded` and `expireUnanswered` in [bookings](../bookings/README.md).
- A status can lag by up to a minute.
