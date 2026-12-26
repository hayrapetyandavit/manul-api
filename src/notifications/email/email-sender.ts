import { Injectable, Logger } from '@nestjs/common';
import { EmailContent } from './booking-email';

export type Email = EmailContent & { to: string };

export type SendEmailOptions = {
  /** Repeating a send with the same key must not deliver a second email. */
  idempotencyKey: string;
  signal: AbortSignal;
};

/** The email provider. Implementations throw when the email was not accepted. */
export abstract class EmailSender {
  abstract send(email: Email, options: SendEmailOptions): Promise<void>;
}

/** Used without a provider key, for local development and tests. */
@Injectable()
export class DisabledEmailSender extends EmailSender {
  private readonly logger = new Logger(DisabledEmailSender.name);

  async send(_email: Email, { idempotencyKey }: SendEmailOptions) {
    this.logger.log(`Email is not configured, skipped ${idempotencyKey}`);
  }
}
