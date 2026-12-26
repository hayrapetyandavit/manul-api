import { Prisma } from 'generated/prisma/client';

/** The picture itself is large. Lists carry only the id, and clients load `GET /photos/:id`. */
export const photoId = {
  select: { id: true },
} satisfies Prisma.Pet$photoArgs;

export const photoIds = {
  select: { id: true },
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
} satisfies Prisma.SitterProfile$photosArgs;
