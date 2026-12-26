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
import { resetDb } from './utils/reset-db';
import { futureRange } from './utils/time';

describe('Service types (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const grooming = {
    code: 'GROOMING',
    name: 'Grooming',
    description: 'Bath and brush',
    overnight: false,
    sortOrder: 50,
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await resetDb(prisma);
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('lists the former enum values in order', async () => {
    const user = await createUser(prisma);
    await http().get('/service-types/all').expect(401);

    const { body } = await http()
      .get('/service-types')
      .set(bearer(user))
      .expect(200);

    expect(
      body.map((type: { code: string; overnight: boolean }) => [
        type.code,
        type.overnight,
      ]),
    ).toEqual([
      ['WALKING', false],
      ['DAYCARE', false],
      ['HOME_VISIT', false],
      ['OVERNIGHT', true],
    ]);
  });

  it('lets only admins manage types', async () => {
    const user = await createUser(prisma);
    const auth = bearer(user);
    await http().get('/service-types/all').set(auth).expect(403);
    await http().post('/service-types').set(auth).send(grooming).expect(403);
    await http()
      .patch('/service-types/WALKING')
      .set(auth)
      .send({ isActive: false })
      .expect(403);
    await http()
      .patch('/users/me')
      .set(auth)
      .send({ role: 'ADMIN' })
      .expect(400);

    // The same token works once the role is granted.
    await prisma.user.update({
      where: { id: user.id },
      data: { role: 'ADMIN' },
    });
    await http().get('/service-types/all').set(auth).expect(200);
  });

  it('creates a type that sitters can offer', async () => {
    const admin = bearer(await createUser(prisma, 'ADMIN'));
    const sitter = await createUser(prisma);
    await createSitter(prisma, sitter.id);
    const offer = { ...serviceBody, type: 'GROOMING' };

    await http()
      .post('/sitters/services')
      .set(bearer(sitter))
      .send(offer)
      .expect(400);

    await http().post('/service-types').set(admin).send(grooming).expect(201);
    await http().post('/service-types').set(admin).send(grooming).expect(409);
    await http()
      .patch('/service-types/MISSING')
      .set(admin)
      .send({ name: 'Nope' })
      .expect(404);
    await http()
      .patch('/service-types/GROOMING')
      .set(admin)
      .send({ overnight: true })
      .expect(400);

    const { body } = await http()
      .post('/sitters/services')
      .set(bearer(sitter))
      .send(offer)
      .expect(201);
    expect(body).toMatchObject({
      type: 'GROOMING',
      serviceType: { name: 'Grooming', isActive: true },
    });
  });

  it('deactivates a type without touching services or bookings', async () => {
    const admin = bearer(await createUser(prisma, 'ADMIN'));
    const owner = await createUser(prisma);
    const sitter = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const { profile, service } = await createSitter(prisma, sitter.id);
    const range = futureRange();
    const bookingBody = {
      petId: pet.id,
      sitterProfileId: profile.id,
      sitterServiceId: service.id,
    };
    const book = (days: number) =>
      http()
        .post('/bookings')
        .set(bearer(owner))
        .send({ ...bookingBody, ...futureRange(days) });
    const setActive = (isActive: boolean) =>
      http()
        .patch('/service-types/WALKING')
        .set(admin)
        .send({ isActive, name: 'Walking' })
        .expect(200);
    const publicServices = async () => {
      const { body } = await http()
        .get(`/users/${sitter.id}`)
        .set(bearer(owner))
        .expect(200);
      return body.sitterProfile.sitterServices;
    };
    const search = async () => {
      const { body } = await http()
        .get('/sitters')
        .query(range)
        .set(bearer(owner))
        .expect(200);
      return body.map(({ id }: { id: number }) => id);
    };

    const booking = await book(4).expect(201);
    expect(await search()).toEqual([sitter.id]);
    await setActive(false);

    const active = await http().get('/service-types').set(bearer(owner));
    expect(active.body).toHaveLength(3);
    const all = await http().get('/service-types/all').set(admin);
    expect(all.body).toHaveLength(4);

    expect(await publicServices()).toEqual([]);
    expect(await search()).toEqual([]);
    await http()
      .get(`/sitters/${profile.id}/availability`)
      .query({
        sitterServiceId: service.id,
        from: range.startTime,
        to: range.endTime,
      })
      .set(bearer(owner))
      .expect(404);
    await book(6).expect(404);

    // The sitter still sees and edits the service, and handles the booking.
    const own = await http()
      .patch(`/sitters/services/${service.id}`)
      .set(bearer(sitter))
      .send({ type: 'WALKING', price: 30 })
      .expect(200);
    expect(own.body.serviceType.isActive).toBe(false);
    const accepted = await http()
      .patch(`/bookings/${booking.body.id}`)
      .set(bearer(sitter))
      .send({ status: 'ACCEPTED' })
      .expect(200);
    expect(accepted.body.sitterService.serviceType.name).toBe('Walking');
    expect(Number(accepted.body.price)).toBe(25);

    await setActive(true);
    expect(await publicServices()).toHaveLength(1);
    await book(6).expect(201);
  });
});
