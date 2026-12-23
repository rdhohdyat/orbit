import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AppError } from './app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Mencegah CSRF. Browser mengirim cookie secara otomatis, jadi situs lain bisa
 * mencoba mengirim perubahan atas nama pengguna. Browser juga selalu
 * menuliskan alamat asalnya di header Origin, dan itu yang diperiksa di sini.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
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
