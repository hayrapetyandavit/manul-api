import { NonRetryableMessageError } from '@nestjs/outbox';
import { ResendEmailSender } from './resend-email-sender';

describe('ResendEmailSender', () => {
  const email = {
    to: 'olga@example.com',
    subject: 'Hello',
    text: 'Hello',
    html: '<p>Hello</p>',
  };
  const signal = new AbortController().signal;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchMock.mockRestore();
  });

  function send() {
    return new ResendEmailSender('re_key', 'Manul <hi@manul.test>').send(
      email,
      { idempotencyKey: 'booking.accepted/1', signal },
    );
  }

  it('posts the email with the idempotency key', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 'email-id' }));

    await send();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: 'Bearer re_key',
        'Content-Type': 'application/json',
        'Idempotency-Key': 'booking.accepted/1',
      },
      signal,
    });
    expect(JSON.parse(init.body)).toEqual({
      from: 'Manul <hi@manul.test>',
      ...email,
    });
  });

  it.each([
    [422, true],
    [400, true],
    [401, false],
    [409, false],
    [429, false],
    [500, false],
  ])('treats status %i as permanent: %s', async (status, permanent) => {
    fetchMock.mockResolvedValue(
      Response.json(
        { name: 'some_error', message: 'Refused olga@example.com' },
        { status },
      ),
    );

    const error = await send().catch((e) => e);

    expect(error.message).toBe(`Resend answered ${status} (some_error)`);
    expect(error instanceof NonRetryableMessageError).toBe(permanent);
  });

  it('reports a failure without a JSON body', async () => {
    fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }));

    await expect(send()).rejects.toThrow('Resend answered 502 (unknown error)');
  });
});
