import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';

const COOKIE_NAME = 'orbit_session';

@Injectable()
export class SessionCookie {
  private readonly options: CookieOptions;

  constructor(@Inject(ENV) env: Env) {
    this.options = {
      httpOnly: true, // Tidak bisa dibaca JavaScript di halaman.
      sameSite: 'lax', // Tidak ikut terkirim pada POST dari situs lain.
      secure: env.NODE_ENV === 'production', // Localhost tidak memakai HTTPS.
      path: '/',
    };
  }

  read(request: Request): string | undefined {
    const cookies: Record<string, unknown> = request.cookies;
    const token = cookies[COOKIE_NAME];
    return typeof token === 'string' && token !== '' ? token : undefined;
  }

  write(response: Response, token: string, expires: Date): void {
    response.cookie(COOKIE_NAME, token, { ...this.options, expires });
  }

  clear(response: Response): void {
    response.clearCookie(COOKIE_NAME, this.options);
  }
}
