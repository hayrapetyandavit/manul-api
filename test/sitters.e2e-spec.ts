import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from 'src/prisma/prisma.service';
import { bearer } from './utils/auth';
import { createTestApp } from './utils/create-test-app';
import {
  createPet,
  createSitter,
  createUser,
  serviceBody,
} from './utils/factories';
import { expectMessage } from './utils/messages';
import { resetDb } from './utils/reset-db';
import { futureRange } from './utils/time';

describe('Sitters (e2e)', () => {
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

  it('lists other sitters and manages one profile per user', async () => {
    const caller = await createUser(prisma);
    const sitter = await createUser(prisma);
    const ownerOnly = await createUser(prisma);

    await request(app.getHttpServer())
      .post('/sitters/profile')
      .set(bearer(sitter))
      .send({ description: 'No zone' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/sitters/profile')
      .set(bearer(sitter))
      .send({ description: 'Bad zone', timezone: 'Mars/Olympus' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/sitters/profile')
      .set(bearer(sitter))
      .send({
        description: 'Cat specialist',
        experienceYears: 4,
        timezone: 'Asia/Tbilisi',
      })
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post('/sitters/profile')
      .set(bearer(sitter))
      .send({ description: 'Again', timezone: 'UTC' })
      .expect(409);

    expectMessage(duplicate.body, 'already exists');

    const list = await request(app.getHttpServer())
      .get('/sitters')
      .set(bearer(caller))
      .expect(200);

    const ids = list.body.map((user: { id: number }) => user.id);
    expect(ids).toContain(sitter.id);
    expect(ids).not.toContain(caller.id);
    expect(ids).not.toContain(ownerOnly.id);
    expect(list.body[0]).not.toHaveProperty('email');
    expect(list.body[0]).not.toHaveProperty('googleId');

    const profile = await request(app.getHttpServer())
      .get('/sitters/profile')
      .set(bearer(sitter))
      .expect(200);

    expect(profile.body.description).toBe('Cat specialist');
    expect(profile.body.timezone).toBe('Asia/Tbilisi');

    const updated = await request(app.getHttpServer())
      .patch('/sitters/profile')
      .set(bearer(sitter))
      .send({ experienceYears: 5 })
      .expect(200);

    expect(updated.body.experienceYears).toBe(5);

    await request(app.getHttpServer())
      .delete('/sitters/profile')
      .set(bearer(sitter))
      .expect(200);

    await request(app.getHttpServer())
      .get('/sitters/profile')
      .set(bearer(sitter))
      .expect(404);
  });

  it('allows one service per type and only the owner can change it', async () => {
    const sitter = await createUser(prisma);
    const stranger = await createUser(prisma);

    await request(app.getHttpServer())
      .post('/sitters/profile')
      .set(bearer(sitter))
      .send({ description: 'Walker', timezone: 'UTC' })
      .expect(201);

    const created = await request(app.getHttpServer())
      .post('/sitters/services')
      .set(bearer(sitter))
      .send(serviceBody)
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post('/sitters/services')
      .set(bearer(sitter))
      .send({ ...serviceBody, price: 40 })
      .expect(409);

    expectMessage(duplicate.body, 'already exists');

    const daycare = await request(app.getHttpServer())
      .post('/sitters/services')
      .set(bearer(sitter))
      .send({ ...serviceBody, type: 'DAYCARE', price: 50 })
      .expect(201);

    expect(daycare.body.type).toBe('DAYCARE');

    const updated = await request(app.getHttpServer())
      .patch(`/sitters/services/${created.body.id}`)
      .set(bearer(sitter))
      .send({ price: 30 })
      .expect(200);

    expect(Number(updated.body.price)).toBe(30);

    await request(app.getHttpServer())
      .patch(`/sitters/services/${created.body.id}`)
      .set(bearer(stranger))
      .send({ price: 1 })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/sitters/services/${created.body.id}`)
      .set(bearer(stranger))
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/sitters/services/${created.body.id}`)
      .set(bearer(sitter))
      .expect(200);
  });

  it('rejects null for required fields and clears optional ones', async () => {
    const sitter = await createUser(prisma);
    const { service } = await createSitter(prisma, sitter.id);
    const patch = (path: string, body: object) =>
      request(app.getHttpServer()).patch(path).set(bearer(sitter)).send(body);

    for (const field of ['timezone', 'givesMedication']) {
      const response = await patch('/sitters/profile', {
        [field]: null,
      }).expect(400);
      expectMessage(response.body, field);
    }
    await patch('/sitters/profile', {
      description: null,
      experienceYears: null,
      city: null,
    }).expect(200);

    for (const field of ['type', 'petTypes', 'price']) {
      const response = await patch(`/sitters/services/${service.id}`, {
        [field]: null,
      }).expect(400);
      expectMessage(response.body, field);
    }
    await patch(`/sitters/services/${service.id}`, {
      durationMin: null,
      description: null,
    }).expect(200);
  });

  it('requires at least one pet type on a service', async () => {
    const sitter = await createUser(prisma);
    const { service } = await createSitter(prisma, sitter.id);

    const created = await request(app.getHttpServer())
      .post('/sitters/services')
      .set(bearer(sitter))
      .send({ ...serviceBody, type: 'DAYCARE', petTypes: [] })
      .expect(400);
    expectMessage(created.body, 'petTypes');

    await request(app.getHttpServer())
      .patch(`/sitters/services/${service.id}`)
      .set(bearer(sitter))
      .send({ petTypes: [] })
      .expect(400);
  });

  it('answers 404 for a missing service and for another sitter’s', async () => {
    const sitter = await createUser(prisma);
    const other = await createUser(prisma);
    const { service } = await createSitter(prisma, sitter.id);
    const get = (id: number, user: typeof sitter) =>
      request(app.getHttpServer())
        .get(`/sitters/services/${id}`)
        .set(bearer(user));

    await get(service.id, sitter).expect(200);
    await get(service.id, other).expect(404);
    await get(service.id + 1000, sitter).expect(404);
  });

  it('deletes a profile with its services once no booking is open', async () => {
    const sitter = await createUser(prisma);
    const owner = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const { profile, service } = await createSitter(prisma, sitter.id);
    const { startTime, endTime } = futureRange();
    const { id } = await prisma.booking.create({
      data: {
        ownerId: owner.id,
        petId: pet.id,
        sitterProfileId: profile.id,
        sitterServiceId: service.id,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
      },
    });
    const remove = () =>
      request(app.getHttpServer())
        .delete('/sitters/profile')
        .set(bearer(sitter));

    for (const status of ['PENDING', 'ACCEPTED'] as const) {
      await prisma.booking.update({ where: { id }, data: { status } });
      const response = await remove().expect(409);
      expectMessage(response.body, 'pending or accepted bookings');
      expect(
        await prisma.booking.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({
        sitterProfileId: profile.id,
        sitterServiceId: service.id,
      });
    }

    await prisma.booking.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    await remove().expect(200);
    expect(await prisma.sitterService.count()).toBe(0);
    await remove().expect(404);
  });

  describe('search', () => {
    async function search(
      user: { id: number; email: string },
      query: Record<string, string>,
    ) {
      const response = await request(app.getHttpServer())
        .get('/sitters')
        .query(query)
        .set(bearer(user as Parameters<typeof bearer>[0]))
        .expect(200);
      return response.body as {
        id: number;
        averageRating: number | null;
        reviewCount: number;
        sitterProfile: { sitterServices: { type: string }[] };
      }[];
    }

    it('matches part of the city in any letter case', async () => {
      const caller = await createUser(prisma);
      const near = await createUser(prisma);
      const unset = await createUser(prisma);
      await createSitter(prisma, unset.id);

      await request(app.getHttpServer())
        .post('/sitters/profile')
        .set(bearer(near))
        .send({ timezone: 'UTC', city: '  Tbilisi ' })
        .expect(201)
        .expect(({ body }) => expect(body.city).toBe('Tbilisi'));

      expect((await search(caller, { city: 'tbil' })).map((s) => s.id)).toEqual(
        [near.id],
      );
      expect(await search(caller, { city: 'Paris' })).toEqual([]);
      expect(await search(caller, {})).toHaveLength(2);
    });

    it('leaves out sitters who are booked, blocked, or closed', async () => {
      const caller = await createUser(prisma);
      const pet = await createPet(prisma, caller.id);
      const range = futureRange();
      const times = {
        startTime: new Date(range.startTime),
        endTime: new Date(range.endTime),
      };
      const [free, booked, blocked, closed] = [
        await createUser(prisma),
        await createUser(prisma),
        await createUser(prisma),
        await createUser(prisma),
      ];
      await createSitter(prisma, free.id);
      const bookedSitter = await createSitter(prisma, booked.id);
      const blockedSitter = await createSitter(prisma, blocked.id);
      const closedSitter = await createSitter(prisma, closed.id);

      await prisma.booking.create({
        data: {
          ownerId: caller.id,
          petId: pet.id,
          sitterProfileId: bookedSitter.profile.id,
          sitterServiceId: bookedSitter.service.id,
          ...times,
        },
      });
      await prisma.availabilityOverride.create({
        data: {
          sitterProfileId: blockedSitter.profile.id,
          type: 'BLOCK',
          ...times,
        },
      });
      // Open only on another weekday, which closes walks but not overnight.
      await prisma.weeklyAvailability.create({
        data: {
          sitterProfileId: closedSitter.profile.id,
          weekday: ((times.startTime.getUTCDay() + 2) % 7) + 1,
          startMinute: 0,
          endMinute: 60,
        },
      });
      await prisma.sitterService.create({
        data: {
          sitterProfileId: closedSitter.profile.id,
          type: 'OVERNIGHT',
          petTypes: ['DOG'],
          price: 50,
        },
      });

      const found = await search(caller, range);
      expect(
        Object.fromEntries(
          found.map((sitter) => [
            sitter.id,
            sitter.sitterProfile.sitterServices.map((item) => item.type),
          ]),
        ),
      ).toEqual({ [free.id]: ['WALKING'], [closed.id]: ['OVERNIGHT'] });
    });

    it('rejects half a visit time and visits over seven days', async () => {
      const caller = await createUser(prisma);
      const { startTime, endTime } = futureRange();

      for (const query of [
        { startTime },
        { endTime },
        { startTime, endTime: futureRange(12).endTime },
      ]) {
        await request(app.getHttpServer())
          .get('/sitters')
          .query(query)
          .set(bearer(caller))
          .expect(400);
      }
    });

    it('returns the same rating as the reviews endpoint', async () => {
      const caller = await createUser(prisma);
      const sitter = await createUser(prisma);
      const pet = await createPet(prisma, caller.id);
      const sitterPet = await createPet(prisma, sitter.id);
      const { profile, service } = await createSitter(prisma, sitter.id);
      const other = await createSitter(prisma, caller.id);

      async function review(
        ownerId: number,
        petId: number,
        target: typeof other,
        reviewerId: number,
        rating: number,
      ) {
        const booking = await prisma.booking.create({
          data: {
            ownerId,
            petId,
            sitterProfileId: target.profile.id,
            sitterServiceId: target.service.id,
            startTime: new Date('2026-01-01T10:00:00Z'),
            endTime: new Date('2026-01-01T11:00:00Z'),
            status: 'COMPLETED',
          },
        });
        await prisma.review.create({
          data: { bookingId: booking.id, reviewerId, rating },
        });
      }
      const mine = { profile, service };
      await review(caller.id, pet.id, mine, caller.id, 5);
      await review(caller.id, pet.id, mine, caller.id, 4);
      // Written by the sitter, so it is not about them.
      await review(caller.id, pet.id, mine, sitter.id, 1);
      // Received as a pet owner, so it says nothing about their sitting.
      await review(sitter.id, sitterPet.id, other, caller.id, 2);

      const [listed] = await search(caller, {});
      const reviews = await request(app.getHttpServer())
        .get(`/reviews/sitter/${sitter.id}`)
        .expect(200);

      expect(listed.reviewCount).toBe(2);
      expect(listed.reviewCount).toBe(reviews.body.reviewCount);
      expect(listed.averageRating).toBeCloseTo(reviews.body.averageRating);
    });
  });
});
