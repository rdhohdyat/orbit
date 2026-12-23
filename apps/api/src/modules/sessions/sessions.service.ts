import { Injectable } from '@nestjs/common';
import { createSecretToken, hashSecretToken } from '../../common/secret-token.js';
import type { AuthenticatedSession } from './authenticated-session.js';
import { SessionsRepository } from './sessions.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_LIFETIME_MS = 30 * DAY_MS;

@Injectable()
export class SessionsService {
  constructor(private readonly sessionsRepository: SessionsRepository) {}

  async create(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const now = new Date();
    await this.sessionsRepository.deleteExpired(userId, now);

    const token = createSecretToken();
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
    await this.sessionsRepository.create({ userId, tokenHash: token.hash, expiresAt });
    return { token: token.value, expiresAt };
  }

  /**
   * Memeriksa token dan memperpanjang sesi yang masih dipakai. Perpanjangan
   * ditulis paling sering sekali sehari agar tidak membebani database.
   */
  async authenticate(
    token: string,
  ): Promise<{ session: AuthenticatedSession; renewedUntil?: Date } | undefined> {
    const now = new Date();
    const active = await this.sessionsRepository.findActive(hashSecretToken(token), now);
    if (!active) {
      return undefined;
    }

    const session = { sessionId: active.id, user: active.user };
    const newExpiry = new Date(now.getTime() + SESSION_LIFETIME_MS);
    if (newExpiry.getTime() - active.expiresAt.getTime() < DAY_MS) {
      return { session };
    }

    await this.sessionsRepository.extend(active.id, newExpiry);
    return { session, renewedUntil: newExpiry };
  }

  async revoke(token: string): Promise<void> {
    await this.sessionsRepository.deleteByTokenHash(hashSecretToken(token));
  }
}
