import { Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppError } from '../../common/app-error.js';
import type { AuthenticatedSession } from './authenticated-session.js';
import { SessionCookie } from './session-cookie.js';
import { IS_PUBLIC } from './session.decorators.js';
import { SessionsService } from './sessions.service.js';

export interface AuthenticatedRequest extends Request {
  session?: AuthenticatedSession;
}

/** Berjalan untuk setiap permintaan, kecuali rute yang diberi `@Public()`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionsService: SessionsService,
    private readonly sessionCookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();

    const token = this.sessionCookie.read(request);
    const result = token ? await this.sessionsService.authenticate(token) : undefined;
    if (!token || !result) {
      this.sessionCookie.clear(response);
      throw new AppError(401, {
        code: 'UNAUTHENTICATED',
        message: 'Silakan masuk terlebih dahulu.',
      });
    }

    if (result.renewedUntil) {
      this.sessionCookie.write(response, token, result.renewedUntil);
    }
    request.session = result.session;
    return true;
  }
}
