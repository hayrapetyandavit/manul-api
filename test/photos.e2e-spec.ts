import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from 'src/prisma/prisma.service';
import { bearer } from './utils/auth';
import { createTestApp } from './utils/create-test-app';
import { createPet, createSitter, createUser } from './utils/factories';
import { expectMessage } from './utils/messages';
import { resetDb } from './utils/reset-db';

const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(2000, 7),
]);

describe('Photos (e2e)', () => {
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

  it('stores, replaces, serves and removes a pet photo', async () => {
    const owner = await createUser(prisma);
    const stranger = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const upload = (user: typeof owner) =>
      request(app.getHttpServer())
        .put(`/pets/${pet.id}/photo`)
        .set(bearer(user))
        .attach('photo', jpeg, 'bars.jpg');

    await upload(stranger).expect(404);
    const first = await upload(owner).expect(200);
    const second = await upload(owner).expect(200);
    expect(Object.keys(second.body)).toEqual(['id']);
    expect(second.body.id).not.toBe(first.body.id);

    await request(app.getHttpServer())
      .get(`/photos/${first.body.id}`)
      .expect(404);

    // No token: this is what an <img> on the portal sends.
    const image = await request(app.getHttpServer())
      .get(`/photos/${second.body.id}`)
      .expect(200)
      .expect('Content-Type', 'image/jpeg')
      .expect('Cross-Origin-Resource-Policy', 'cross-origin')
      .expect('X-Content-Type-Options', 'nosniff');
    expect(Buffer.compare(image.body, jpeg)).toBe(0);

    const me = await request(app.getHttpServer())
      .get('/users/me')
      .set(bearer(owner))
      .expect(200);
    expect(me.body.pets[0].photo).toEqual({ id: second.body.id });

    const remove = (user: typeof owner) =>
      request(app.getHttpServer())
        .delete(`/pets/${pet.id}/photo`)
        .set(bearer(user));
    await remove(stranger).expect(404);
    await remove(owner).expect(200);
    await request(app.getHttpServer())
      .get(`/photos/${second.body.id}`)
      .expect(404);
  });

  it('rejects files that are not photos, or are too large', async () => {
    const owner = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const upload = () =>
      request(app.getHttpServer())
        .put(`/pets/${pet.id}/photo`)
        .set(bearer(owner));

    const html = await upload()
      .attach('photo', Buffer.from('<html>'), {
        filename: 'cat.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
    expectMessage(html.body, 'JPEG, PNG or WebP');
    await upload().expect(400);
    await upload()
      .attach(
        'photo',
        Buffer.concat([jpeg, Buffer.alloc(3 * 1024 * 1024)]),
        'a',
      )
      .expect(413);
    await request(app.getHttpServer()).put(`/pets/${pet.id}/photo`).expect(401);
  });

  it('keeps up to eight photos on a sitter profile, in upload order', async () => {
    const sitter = await createUser(prisma);
    const other = await createUser(prisma);
    await createSitter(prisma, sitter.id);
    await createSitter(prisma, other.id);
    const upload = () =>
      request(app.getHttpServer())
        .post('/sitters/profile/photos')
        .set(bearer(sitter))
        .attach('photo', jpeg, 'home.jpg');

    const ids: string[] = [];
    for (let count = 0; count < 7; count += 1) {
      ids.push((await upload().expect(201)).body.id);
    }
    const last = await Promise.all([upload(), upload()]);
    expect(last.map(({ status }) => status).sort()).toEqual([201, 400]);
    ids.push(last.find(({ status }) => status === 201)!.body.id);

    const listing = await request(app.getHttpServer())
      .get(`/sitters/by-user/${sitter.id}`)
      .expect(200);
    expect(
      listing.body.sitterProfile.photos.map(({ id }: { id: string }) => id),
    ).toEqual(ids);

    const remove = (user: typeof sitter) =>
      request(app.getHttpServer())
        .delete(`/sitters/profile/photos/${ids[0]}`)
        .set(bearer(user));
    await remove(other).expect(404);
    await remove(sitter).expect(200);
  });
});
