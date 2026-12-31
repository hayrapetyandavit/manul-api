# Photos

Uploads, removes and serves pictures of pets and of sitters' homes and guests.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `GET /photos/:id` | Public | The picture itself. Public because an `<img>` cannot send a token |
| `PUT /pets/:id/photo` | JWT, pet's owner | Sets or replaces the pet's photo |
| `DELETE /pets/:id/photo` | JWT, pet's owner | Removes the pet's photo |
| `POST /sitters/profile/photos` | JWT, sitter | Adds a photo to the caller's profile |
| `DELETE /sitters/profile/photos/:id` | JWT, sitter | Removes one of the caller's photos |

Uploads are `multipart/form-data` with one file in the field `photo`. Uploads and removals return `{ id }`.

## Rules

- JPEG, PNG and WebP only. The type is read from the file's content, not its name or declared type. Anything else, or no file, gets 400.
- Files over 3 MB get 413.
- A pet has at most one photo and a sitter profile at most eight. A ninth gets 400.
- Sitter uploads lock the profile row, so simultaneous uploads cannot pass the limit.
- Replacing a pet's photo gives it a new id. Browsers cache each picture for a year, so its content must never change under the same id.
- The API does not resize pictures or strip location data. The portal does both before upload.

## Storage

Pictures are stored in the `photos` table. Deleting a pet or sitter profile deletes its photos. Never select `Photo.data` in lists: use `photoId` or `photoIds` from [`photo.select.ts`](photo.select.ts).

## Related

- Data: `Photo`, which belongs to exactly one `Pet` or `SitterProfile`
- `photo.select.ts` is used by [users](../users/README.md), [pets](../pets/README.md), [sitters](../sitters/README.md) and [bookings](../bookings/README.md)
