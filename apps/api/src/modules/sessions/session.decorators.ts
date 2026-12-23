import { SetMetadata, createParamDecorator } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from './session.guard.js';

export const IS_PUBLIC = 'isPublic';

/** Membuka rute tanpa login. Tanpa decorator ini, semua rute memerlukan sesi. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!request.session) {
    throw new Error('@CurrentSession() tidak bisa dipakai di rute publik');
  }
  return request.session;
});
