import { Inject, Injectable, SetMetadata } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AppError } from './app-error.js';

const SKIP_ORIGIN_CHECK = 'skipOriginCheck';

/** Untuk rute yang dipanggil server lain dan tidak memakai cookie. */
export const SkipOriginCheck = () => SetMetadata(SKIP_ORIGIN_CHECK, true);

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Mencegah CSRF. Browser mengirim cookie secara otomatis, jadi situs lain bisa
 * mencoba mengirim perubahan atas nama pengguna. Browser juga selalu
 * menuliskan alamat asalnya di header Origin, dan itu yang diperiksa di sini.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isSkipped = this.reflector.getAllAndOverride<boolean | undefined>(SKIP_ORIGIN_CHECK, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isSkipped) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method) || request.headers.origin === this.env.WEB_ORIGIN) {
      return true;
    }
    throw new AppError(403, {
      code: 'ORIGIN_NOT_ALLOWED',
      message: 'Permintaan ini hanya bisa dikirim dari aplikasi Orbit.',
    });
  }
}
