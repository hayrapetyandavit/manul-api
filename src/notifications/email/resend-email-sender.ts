import { NonRetryableMessageError } from '@nestjs/outbox';
import { Email, EmailSender, SendEmailOptions } from './email-sender';

/** Statuses for an email that Resend will refuse however often it is sent. */
const permanentStatuses = [400, 422];

export class ResendEmailSender extends EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {
    super();
  }

  async send(email: Email, { idempotencyKey, signal }: SendEmailOptions) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ from: this.from, ...email }),
      signal,
    });

    if (response.ok) {
      return;
    }

    // The outbox logs and stores this message. Resend's own text can contain
    // the recipient's address, so only its error name is kept.
    const body = await response.json().catch(() => null);
    const message = `Resend answered ${response.status} (${body?.name ?? 'unknown error'})`;

    if (permanentStatuses.includes(response.status)) {
      throw new NonRetryableMessageError(message);
    }
    throw new Error(message);
  }
}
