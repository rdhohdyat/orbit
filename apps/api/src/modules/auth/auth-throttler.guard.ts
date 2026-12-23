import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

/**
 * Membatasi percobaan per kombinasi IP dan email. Dengan begitu satu orang
 * yang salah password tidak menghalangi rekan di jaringan yang sama.
 */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(request: Request): Promise<string> {
    const body: unknown = request.body;
    const email =
      typeof body === 'object' && body !== null && 'email' in body ? String(body.email) : '';
    return `${request.ip}|${email.trim().toLowerCase()}`;
  }
}
