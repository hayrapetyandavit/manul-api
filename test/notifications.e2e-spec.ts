import { INestApplication } from '@nestjs/common';
import { OutboxRelay } from '@nestjs/outbox';
import request from 'supertest';
import { EmailSender } from 'src/notifications/email/email-sender';
import { PrismaService } from 'src/prisma/prisma.service';
import { bearer } from './utils/auth';
import { createTestApp } from './utils/create-test-app';
import { createPet, createSitter, createUser } from './utils/factories';
import { resetDb } from './utils/reset-db';
import { futureRange } from './utils/time';

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let relay: OutboxRelay;
  let send: jest.SpyInstance;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    relay = app.get(OutboxRelay);
    send = jest.spyOn(app.get(EmailSender), 'send');
  });

  beforeEach(async () => {
    await resetDb(prisma);
    send.mockReset().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  async function requestedBooking() {
    const owner = await createUser(prisma);
    const sitter = await createUser(prisma);
    const pet = await createPet(prisma, owner.id);
    const { profile, service } = await createSitter(prisma, sitter.id);
    const { body } = await request(app.getHttpServer())
      .post('/bookings')
      .set(bearer(owner))
      .send({
        petId: pet.id,
        sitterProfileId: profile.id,
        sitterServiceId: service.id,
        ...futureRange(),
      })
      .expect(201);

    return { owner, sitter, bookingId: body.id as number };
  }

  function patch(
    bookingId: number,
    user: { id: number; email: string },
    body: object,
  ) {
    return request(app.getHttpServer())
      .patch(`/bookings/${bookingId}`)
      .set(bearer(user))
      .send(body);
  }

  const sent = () =>
    send.mock.calls.map(([email]) => [email.to, email.subject]);

  it('emails the other party about each step, in order', async () => {
    const { owner, sitter, bookingId } = await requestedBooking();
    await patch(bookingId, sitter, { status: 'ACCEPTED' }).expect(200);
    await patch(bookingId, sitter, { status: 'CANCELLED' }).expect(200);

    await relay.runOnce();

    expect(sent()).toEqual([
      [sitter.email, 'New sitting request for Milo'],
      [owner.email, 'Your booking for Milo is accepted'],
      [owner.email, 'Booking for Milo was cancelled'],
    ]);
    expect(await relay.stats()).toMatchObject({ pending: 0, deadLetters: 0 });
  });

  it('emails the sitter when the owner cancels', async () => {
    const { owner, sitter, bookingId } = await requestedBooking();
    await relay.runOnce();
    send.mockClear();

    await patch(bookingId, owner, { status: 'CANCELLED' }).expect(200);
    await relay.runOnce();

    expect(sent()).toEqual([[sitter.email, 'Booking for Milo was cancelled']]);
  });

  it('sends nothing for a notes change or a refused status change', async () => {
    const { owner, bookingId } = await requestedBooking();
    await relay.runOnce();
    send.mockClear();

    await patch(bookingId, owner, { ownerNotes: 'Gate code 1' }).expect(200);
    await patch(bookingId, owner, { status: 'ACCEPTED' }).expect(400);
    await relay.runOnce();

    expect(send).not.toHaveBeenCalled();
  });

  it('publishes one event when the same answer arrives twice at once', async () => {
    const { sitter, bookingId } = await requestedBooking();
    await relay.runOnce();
    send.mockClear();

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        patch(bookingId, sitter, { status: 'ACCEPTED' }),
      ),
    );
    await relay.runOnce();

    expect(responses.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps a failed email for a retry with the same idempotency key', async () => {
    const { sitter } = await requestedBooking();
    send.mockRejectedValueOnce(new Error('Resend answered 500'));

    expect(await relay.runOnce()).toMatchObject({ retried: 1 });
    await prisma.$executeRawUnsafe(
      'UPDATE nest_outbox.messages SET available_at = created_at',
    );
    expect(await relay.runOnce()).toMatchObject({ published: 1 });

    expect(sent()).toEqual([
      [sitter.email, 'New sitting request for Milo'],
      [sitter.email, 'New sitting request for Milo'],
    ]);
    const keys = send.mock.calls.map(([, options]) => options.idempotencyKey);
    expect(keys[0]).toBe(keys[1]);
  });
});
