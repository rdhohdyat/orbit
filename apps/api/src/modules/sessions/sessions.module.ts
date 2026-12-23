import { Module } from '@nestjs/common';
import { SessionCookie } from './session-cookie.js';
import { SessionsRepository } from './sessions.repository.js';
import { SessionsService } from './sessions.service.js';

@Module({
  providers: [SessionsService, SessionsRepository, SessionCookie],
  exports: [SessionsService, SessionsRepository, SessionCookie],
})
export class SessionsModule {}
