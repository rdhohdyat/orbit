import { Inject, Injectable, Logger } from '@nestjs/common';
import type { GithubAccount, GithubAuthorization, GithubLinkResult } from '@orbit/contracts';
import { createHash, randomBytes } from 'node:crypto';
import { createSecretToken, hashSecretToken } from '../../common/secret-token.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import type { GithubCallback } from './github-callback.js';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import { githubDisabledError } from './github-errors.js';
import { GithubIdentitiesRepository } from './github-identities.repository.js';
import { GithubTokensService } from './github-tokens.service.js';
import { GithubClient } from './github.client.js';
import { GithubUnauthorizedError, GithubUnavailableError } from './github-http.js';

const AUTHORIZATION_LIFETIME_MS = 10 * 60 * 1000;
const DEFAULT_RETURN_TO = '/account';

@Injectable()
export class GithubAccountsService {
  private readonly logger = new Logger(GithubAccountsService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null,
    private readonly identitiesRepository: GithubIdentitiesRepository,
    private readonly tokensService: GithubTokensService,
    private readonly githubClient: GithubClient,
  ) {}

  async getAccount(userId: string): Promise<GithubAccount> {
    const identity = await this.identitiesRepository.find(userId);
    return { isEnabled: this.config !== null, login: identity?.login ?? null };
  }

  /**
   * Membuat alamat izin di GitHub. `state` membuktikan bahwa balasannya untuk
   * sesi ini. `code_verifier` (PKCE) membuat kode yang dicuri tidak berguna.
   */
  async authorize(session: AuthenticatedSession, returnTo: string): Promise<GithubAuthorization> {
    if (!this.config) {
      throw githubDisabledError();
    }
    const now = Date.now();
    await this.identitiesRepository.deleteExpiredAuthorizations(new Date(now));

    const state = createSecretToken();
    const codeVerifier = randomBytes(32).toString('base64url');
    await this.identitiesRepository.createAuthorization({
      stateHash: state.hash,
      sessionId: session.sessionId,
      codeVerifier,
      returnTo,
      expiresAt: new Date(now + AUTHORIZATION_LIFETIME_MS),
    });

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.callbackUrl,
      state: state.value,
      code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
      code_challenge_method: 'S256',
    });
    return { url: `https://github.com/login/oauth/authorize?${params}` };
  }

  /** Mengembalikan halaman Orbit yang harus dibuka, beserta hasilnya. */
  async finish(session: AuthenticatedSession, { state, code }: GithubCallback): Promise<string> {
    const authorization = state
      ? await this.identitiesRepository.takeAuthorization(hashSecretToken(state), session.sessionId)
      : undefined;
    if (!authorization || authorization.expiresAt.getTime() <= Date.now()) {
      return withResult(DEFAULT_RETURN_TO, 'expired');
    }

    const { returnTo, codeVerifier } = authorization;
    // Tanpa kode, pengguna menekan Batal di GitHub.
    const result = code ? await this.link(session.user.id, code, codeVerifier) : 'cancelled';
    return withResult(returnTo, result);
  }

  async unlink(userId: string): Promise<void> {
    await this.identitiesRepository.delete(userId);
  }

  private async link(
    userId: string,
    code: string,
    codeVerifier: string,
  ): Promise<GithubLinkResult> {
    try {
      const tokens = await this.githubClient.exchangeCode(code, codeVerifier);
      const githubUser = await this.githubClient.getUser(tokens.access_token);

      return await this.db.transaction(async (tx) => {
        const current = await this.identitiesRepository.lock(userId, tx);
        await this.identitiesRepository.delete(userId, tx);
        const isCreated = await this.identitiesRepository.create(
          {
            userId,
            githubUserId: githubUser.id,
            login: githubUser.login,
            ...this.tokensService.encrypt(tokens),
          },
          tx,
        );
        if (!isCreated && current) {
          // Tautan lama tetap berlaku jika akun baru tidak bisa dipakai.
          await this.identitiesRepository.create(current, tx);
        }
        return isCreated ? 'linked' : 'taken';
      });
    } catch (error) {
      if (error instanceof GithubUnauthorizedError || error instanceof GithubUnavailableError) {
        this.logger.warn(`Penautan akun gagal: ${error.message}`);
        return 'failed';
      }
      throw error;
    }
  }
}

function withResult(path: string, result: GithubLinkResult): string {
  return `${path}?github=${result}`;
}
