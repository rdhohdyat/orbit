import { Module } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { MAIL_TRANSPORT, MailService } from './mail.service.js';
import type { MailTransport } from './mail.service.js';

const TIMEOUT_MS = 10_000;

function createMailTransport(env: Env): MailTransport {
  return createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
}

@Module({
  providers: [
    MailService,
    { provide: MAIL_TRANSPORT, inject: [ENV], useFactory: createMailTransport },
  ],
  exports: [MailService],
})
export class MailModule {}
