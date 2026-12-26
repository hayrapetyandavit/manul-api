import { ConfigService } from '@nestjs/config';
import { createEmailSender } from './create-email-sender';
import { DisabledEmailSender } from './email-sender';
import { ResendEmailSender } from './resend-email-sender';

describe('createEmailSender', () => {
  const create = (env: Record<string, string>) =>
    createEmailSender({
      get: (name: string) => env[name],
    } as unknown as ConfigService);

  it('uses Resend when the key and the sender are set', () => {
    expect(
      create({ RESEND_API_KEY: 're_key', EMAIL_FROM: 'hi@manul.test' }),
    ).toBeInstanceOf(ResendEmailSender);
  });

  it('sends nothing without a key outside production', async () => {
    const sender = create({ RESEND_API_KEY: '' });

    expect(sender).toBeInstanceOf(DisabledEmailSender);
    await expect(
      sender.send(
        { to: 'a@b.test', subject: '', text: '', html: '' },
        { idempotencyKey: '1', signal: new AbortController().signal },
      ),
    ).resolves.toBeUndefined();
  });

  it.each([
    [{ NODE_ENV: 'production' }],
    [{ NODE_ENV: 'production', EMAIL_FROM: 'hi@manul.test' }],
    [{ RESEND_API_KEY: 're_key' }],
  ])('refuses an incomplete setup: %j', (env) => {
    expect(() => create(env)).toThrow('RESEND_API_KEY and EMAIL_FROM');
  });
});
