# Reviews

Lets owners and sitters rate each other after a completed booking.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `POST /reviews` | JWT | Reviews a booking |
| `GET /reviews/sitter/:userId` | Public | Reviews owners left for this user as a sitter |
| `GET /reviews/user/:userId` | JWT | All reviews of this user, as a sitter and as an owner |

## Creating a review

| Field | Rule |
|---|---|
| `bookingId` | A `COMPLETED` booking where the caller is the owner or the sitter; otherwise 404 |
| `rating` | Whole number, 1 to 5 |
| `comment` | Optional, up to 2000 characters |

- Each party can review a booking once. A second review gets 409.
- There is no deadline, and reviews cannot be edited or deleted.

## Reading reviews

Both `GET` routes return `{ reviews, averageRating, reviewCount }`, newest first and without paging. `averageRating` is `null` when there are none.

Each review shows the pet's name and breed, but not who wrote it. Keep it that way on the public route.

An unknown user gets an empty list, not 404.

## Related

- Data: `Review`, unique per booking and reviewer
- `summarizeSitters` gives [sitters](../sitters/README.md) the rating, count and latest comment for many sitters in one query. It must count the same reviews as `GET /reviews/sitter/:userId`
