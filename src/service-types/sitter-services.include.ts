import { Prisma } from 'generated/prisma/client';

/** A sitter's own services, including those whose type was deactivated. */
export const ownSitterServices = {
  include: { serviceType: true },
} satisfies Prisma.SitterProfile$sitterServicesArgs;

/** Services other users can see and book. */
export const publicSitterServices = {
  where: { serviceType: { isActive: true } },
  include: { serviceType: true },
} satisfies Prisma.SitterProfile$sitterServicesArgs;
