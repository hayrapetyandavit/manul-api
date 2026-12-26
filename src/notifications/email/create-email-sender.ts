import { ConfigService } from '@nestjs/config';
import { DisabledEmailSender, EmailSender } from './email-sender';
import { ResendEmailSender } from './resend-email-sender';

export function createEmailSender(config: ConfigService): EmailSender {
  const apiKey = config.get<string>('RESEND_API_KEY');
  const from = config.get<string>('EMAIL_FROM');

  if (apiKey && from) {
    return new ResendEmailSender(apiKey, from);
  }

  // A half-finished setup, or production without email, would drop every
  // notification without anyone noticing.
  if (apiKey || config.get<string>('NODE_ENV') === 'production') {
    throw new Error('RESEND_API_KEY and EMAIL_FROM are required to send email');
  }

  return new DisabledEmailSender();
}
