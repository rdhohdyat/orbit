import { Inject, Injectable } from '@nestjs/common';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import {
  githubDisabledError,
  githubNotLinkedError,
  githubUnavailableError,
} from './github-errors.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import type { GithubIdentity } from './github-identities.repository.js';
import { GithubClient } from './github.client.js';
import { GithubUnauthorizedError, GithubUnavailableError } from './github-http.js';
import type { GithubTokens } from './github.client.js';
import { decryptToken, encryptToken } from './token-cipher.js';

/** Diperbarui sedikit lebih awal, agar tidak kedaluwarsa di tengah permintaan. */
const EXPIRY_MARGIN_MS = 60 * 1000;

/** Menyimpan token GitHub pengguna dan memakainya atas nama pengguna itu. */
@Injectable()
export class GithubTokensService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null,
    private readonly identitiesRepository: GithubIdentitiesRepository,
    private readonly githubClient: GithubClient,
  ) {}

  /**
   * Menjalankan `action` dengan token pengguna yang masih berlaku. Jika GitHub
   * menolak tokennya, tautan akun dihapus dan pengguna diminta menautkan lagi.
   */
  async withToken<T>(userId: string, action: (token: string) => Promise<T>): Promise<T> {
    const { encryptionKey } = this.requireConfig();
    const identity = await this.findFresh(userId);
    if (!identity) {
      throw githubNotLinkedError();
    }

    try {
      return await action(decryptToken(identity.accessToken, encryptionKey));
    } catch (error) {
      if (
        error instanceof GithubUnauthorizedError &&
        (await this.identitiesRepository.deleteIfUnchanged(identity))
      ) {
        throw githubNotLinkedError();
      }
      throw toAppError(error);
    }
  }

  encrypt(tokens: GithubTokens) {
    const { encryptionKey } = this.requireConfig();
    return {
      accessToken: encryptToken(tokens.access_token, encryptionKey),
      accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      refreshToken: encryptToken(tokens.refresh_token, encryptionKey),
    };
  }

  private async findFresh(userId: string): Promise<GithubIdentity | undefined> {
    const identity = await this.identitiesRepository.find(userId);
    return !identity || isFresh(identity) ? identity : this.refresh(userId);
  }

  /**
   * GitHub hanya menerima satu refresh token satu kali. Barisnya dikunci agar dua
   * permintaan bersamaan tidak memakai token yang sama.
   */
  private refresh(userId: string): Promise<GithubIdentity | undefined> {
    const { encryptionKey } = this.requireConfig();

    return this.db.transaction(async (tx) => {
      const identity = await this.identitiesRepository.lock(userId, tx);
      // Bisa jadi sudah diperbarui permintaan lain selama menunggu kunci.
      if (!identity || isFresh(identity)) {
        return identity;
      }
      try {
        const tokens = this.encrypt(
          await this.githubClient.refreshTokens(decryptToken(identity.refreshToken, encryptionKey)),
        );
        await this.identitiesRepository.saveTokens(userId, tokens, tx);
        return { ...identity, ...tokens };
      } catch (error) {
        if (error instanceof GithubUnauthorizedError) {
          await this.identitiesRepository.delete(userId, tx);
          return undefined;
        }
        throw toAppError(error);
      }
    });
  }

  private requireConfig(): GithubConfig {
    if (!this.config) {
      throw githubDisabledError();
    }
    return this.config;
  }
}

function isFresh(identity: GithubIdentity): boolean {
  return identity.accessTokenExpiresAt.getTime() > Date.now() + EXPIRY_MARGIN_MS;
}

function toAppError(error: unknown): unknown {
  return error instanceof GithubUnavailableError || error instanceof GithubUnauthorizedError
    ? githubUnavailableError()
    : error;
}
