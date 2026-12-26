import { INestApplication } from '@nestjs/common';
import { DateTime } from 'luxon';
import request from 'supertest';
import { BookingStatus } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { createTestApp } from './utils/create-test-app';
import { createPet, createSitter, createUser } from './utils/factories';
import { resetDb } from './utils/reset-db';

describe('Browsing without signing in (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('shows sitters, their track record, free times and reviews', async () => {
    const sitter = await createUser(prisma);
    const { profile, service } = await createSitter(prisma, sitter.id);
    const owners = [await createUser(prisma), await createUser(prisma)];

    // The first owner came back once. The cancelled booking does not count.
    const visits = [
      { owner: owners[0], status: BookingStatus.COMPLETED },
      { owner: owners[0], status: BookingStatus.COMPLETED },
      { owner: owners[1], status: BookingStatus.COMPLETED },
      { owner: owners[1], status: BookingStatus.CANCELLED },
    ];
    for (const [index, { owner, status }] of visits.entries()) {
      const end = DateTime.now().minus({ days: 10 - index });
      const pet = await createPet(prisma, owner.id);
      const booking = await prisma.booking.create({
        data: {
          ownerId: owner.id,
          petId: pet.id,
          sitterProfileId: profile.id,
          sitterServiceId: service.id,
          startTime: end.minus({ hours: 1 }).toJSDate(),
          endTime: end.toJSDate(),
          status,
        },
      });
      if (status !== BookingStatus.COMPLETED) continue;
      await prisma.review.create({
        data: {
          bookingId: booking.id,
          reviewerId: owner.id,
          rating: 5 - index,
          comment: index === 2 ? null : `Visit ${index + 1}`,
          createdAt: end.toJSDate(),
        },
      });
      await prisma.review.create({
        data: { bookingId: booking.id, reviewerId: sitter.id, rating: 1 },
      });
    }

    const trackRecord = {
      id: sitter.id,
      lastName: 'U',
      averageRating: 4,
      reviewCount: 3,
      latestComment: 'Visit 2',
      completedVisits: 3,
      repeatOwners: 1,
    };
    const list = await get('/sitters').expect(200);
    expect(list.body).toEqual([expect.objectContaining(trackRecord)]);
    expect(list.body[0]).not.toHaveProperty('email');
    const one = await get(`/sitters/by-user/${sitter.id}`).expect(200);
    expect(one.body).toEqual(list.body[0]);
    expect(one.body.sitterProfile.givesMedication).toBe(false);

    const reviews = await get(`/reviews/sitter/${sitter.id}`).expect(200);
    expect(reviews.body).toMatchObject({ averageRating: 4, reviewCount: 3 });
    expect(reviews.body.reviews[0].pet).toEqual({ name: 'Milo', breed: 'Mix' });
    expect(reviews.body.reviews[0]).not.toHaveProperty('booking');
    expect(reviews.body.reviews[0]).not.toHaveProperty('reviewerId');

    await get('/service-types').expect(200);
    const from = DateTime.now().plus({ hours: 1 });
    await get(`/sitters/${profile.id}/availability`)
      .query({
        sitterServiceId: service.id,
        from: from.toUTC().toISO(),
        to: from.plus({ days: 2 }).toUTC().toISO(),
      })
      .expect(200);
  });

  it('keeps owners and account routes private', async () => {
    const owner = await createUser(prisma);

    await get(`/sitters/by-user/${owner.id}`).expect(404);
    for (const path of [
      `/users/${owner.id}`,
      `/reviews/user/${owner.id}`,
      '/users/me',
      '/bookings',
      '/service-types/all',
      '/sitters/profile',
      '/sitters/services',
      '/sitters/availability/weekly-hours',
      '/sitters/availability/overrides',
    ]) {
      await get(path).expect(401);
    }
    // An expired session gets 401 so the portal can sign the user out.
    await get('/sitters').set('Authorization', 'Bearer stale').expect(401);
  });
});
