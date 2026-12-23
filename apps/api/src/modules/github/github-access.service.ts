import { Injectable } from '@nestjs/common';
import type { RepositoryConnection } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import { GithubTokensService } from './github-tokens.service.js';
import { GithubClient } from './github.client.js';

const CACHE_LIFETIME_MS = 60 * 1000;

export type RepositoryAccess = { isGranted: true } | { isGranted: false; reason: DeniedReason };
type DeniedReason = Extract<RepositoryConnection, { access: 'denied' }>['reason'];

/**
 * Menjawab satu pertanyaan: apakah pengguna ini boleh membaca repositori di
 * GitHub saat ini? Semua data GitHub harus melewati pemeriksaan ini sebelum
 * dikirim ke browser. Izin Orbit saja tidak cukup.
 */
@Injectable()
export class GithubAccessService {
  private readonly cache = new Map<string, { canRead: boolean; expiresAt: number }>();

  constructor(
    private readonly identitiesRepository: GithubIdentitiesRepository,
    private readonly tokensService: GithubTokensService,
    private readonly githubClient: GithubClient,
  ) {}

  async check(
    userId: string,
    repository: { repositoryId: number; fullName: string },
  ): Promise<RepositoryAccess> {
    // Selalu dibaca ulang, jadi memutuskan akun langsung berlaku.
    const identity = await this.identitiesRepository.find(userId);
    if (!identity) {
      return { isGranted: false, reason: 'account_not_linked' };
    }

    const key = `${identity.githubUserId}:${repository.repositoryId}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return toAccess(cached.canRead);
    }

    try {
      const found = await this.tokensService.withToken(userId, (token) =>
        this.githubClient.findRepository(token, repository.fullName),
      );
      // ID diperiksa karena nama lama bisa dipakai lagi oleh repositori lain.
      const canRead = found?.id === repository.repositoryId;
      this.remember(key, canRead);
      return toAccess(canRead);
    } catch (error) {
      if (error instanceof AppError && error.body.code === 'GITHUB_NOT_LINKED') {
        return { isGranted: false, reason: 'account_not_linked' };
      }
      throw error;
    }
  }

  private remember(key: string, canRead: boolean): void {
    const now = Date.now();
    for (const [oldKey, entry] of this.cache) {
      if (entry.expiresAt <= now) {
        this.cache.delete(oldKey);
      }
    }
    this.cache.set(key, { canRead, expiresAt: now + CACHE_LIFETIME_MS });
  }
}

function toAccess(canRead: boolean): RepositoryAccess {
  return canRead ? { isGranted: true } : { isGranted: false, reason: 'no_permission' };
}
