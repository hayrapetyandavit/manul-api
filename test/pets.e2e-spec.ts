import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from 'src/prisma/prisma.service';
import { bearer } from './utils/auth';
import { createTestApp } from './utils/create-test-app';
import { createPet, createUser, petBody } from './utils/factories';
import { expectMessage } from './utils/messages';
import { resetDb } from './utils/reset-db';

describe('Pets (e2e)', () => {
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

  it('creates, reads, updates, and deletes a pet for its owner', async () => {
    const owner = await createUser(prisma);
    const auth = bearer(owner);

    const created = await request(app.getHttpServer())
      .post('/pets')
      .set(auth)
      .send(petBody)
      .expect(201);

    expect(created.body.name).toBe('Milo');
    expect(Number(created.body.weightKg)).toBe(12.5);
    expect(created.body.ownerId).toBe(owner.id);

    const found = await request(app.getHttpServer())
      .get(`/pets/${created.body.id}`)
      .set(auth)
      .expect(200);

    expect(found.body.breed).toBe('Mix');
    expect(Number(found.body.weightKg)).toBe(12.5);

    const updated = await request(app.getHttpServer())
      .patch(`/pets/${created.body.id}`)
      .set(auth)
      .send({ name: 'Luna' })
      .expect(200);

    expect(updated.body.name).toBe('Luna');

    await request(app.getHttpServer())
      .delete(`/pets/${created.body.id}`)
      .set(auth)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/pets/${created.body.id}`)
      .set(auth)
      .expect(404);
  });

  it('accepts a birth date without a time', async () => {
    const auth = bearer(await createUser(prisma));

    const created = await request(app.getHttpServer())
      .post('/pets')
      .set(auth)
      .send({ ...petBody, birthDate: '2020-01-15' })
      .expect(201);
    expect(created.body.birthDate).toBe('2020-01-15T00:00:00.000Z');

    const updated = await request(app.getHttpServer())
      .patch(`/pets/${created.body.id}`)
      .set(auth)
      .send({ birthDate: '2021-02-03' })
      .expect(200);
    expect(updated.body.birthDate).toBe('2021-02-03T00:00:00.000Z');
  });

  it('rejects null for required fields and clears optional ones', async () => {
    const owner = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const patch = (body: object) =>
      request(app.getHttpServer())
        .patch(`/pets/${pet.id}`)
        .set(bearer(owner))
        .send(body);

    for (const field of Object.keys(petBody)) {
      const response = await patch({ [field]: null }).expect(400);
      expectMessage(response.body, field);
    }
    await patch({ description: null, vetName: null }).expect(200);
  });

  it('keeps a pet that has bookings', async () => {
    const owner = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    await prisma.booking.create({
      data: {
        ownerId: owner.id,
        petId: pet.id,
        startTime: new Date('2030-01-01T10:00:00.000Z'),
        endTime: new Date('2030-01-01T11:00:00.000Z'),
      },
    });

    const response = await request(app.getHttpServer())
      .delete(`/pets/${pet.id}`)
      .set(bearer(owner))
      .expect(409);

    expectMessage(response.body, 'A pet with bookings cannot be deleted');

    await request(app.getHttpServer())
      .get(`/pets/${pet.id}`)
      .set(bearer(owner))
      .expect(200);
  });

  it('rejects unknown pet fields', async () => {
    const owner = await createUser(prisma);

    const response = await request(app.getHttpServer())
      .post('/pets')
      .set(bearer(owner))
      .send({ ...petBody, unknown: true })
      .expect(400);

    expectMessage(response.body, 'unknown');
  });

  it('hides a pet from another owner', async () => {
    const owner = await createUser(prisma);
    const stranger = await createUser(prisma);

    const created = await request(app.getHttpServer())
      .post('/pets')
      .set(bearer(owner))
      .send(petBody)
      .expect(201);

    const response = await request(app.getHttpServer())
      .get(`/pets/${created.body.id}`)
      .set(bearer(stranger))
      .expect(404);

    expectMessage(response.body, `Pet #${created.body.id} not found`);

    await request(app.getHttpServer())
      .patch(`/pets/${created.body.id}`)
      .set(bearer(stranger))
      .send({ name: 'Stolen' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/pets/${created.body.id}`)
      .set(bearer(stranger))
      .send()
      .expect(404);
  });
});
