import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createEmailSender } from './email/create-email-sender';
import { EmailNotificationsHandler } from './email/email-notifications.handler';
import { EmailSender } from './email/email-sender';
import { NotificationsService } from './notifications.service';

@Module({
  providers: [
    NotificationsService,
    EmailNotificationsHandler,
    {
      provide: EmailSender,
      inject: [ConfigService],
      useFactory: createEmailSender,
    },
  ],
})
export class NotificationsModule {}
