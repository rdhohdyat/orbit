import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import {
  GithubUnauthorizedError,
  GithubUnavailableError,
  getAllPages,
  readBody,
  requestApi,
  send,
} from './github-http.js';

const TOKEN_URL = 'https://github.com/login/oauth/access_token';

const tokenSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
  refresh_token: z.string(),
});
const tokenErrorSchema = z.object({ error: z.string() });

const userSchema = z.object({ id: z.number(), login: z.string() });

const installationSchema = z.object({ id: z.number(), suspended_at: z.string().nullish() });

const repositorySchema = z.object({
  id: z.number(),
  full_name: z.string(),
  default_branch: z.string(),
  permissions: z.object({ admin: z.boolean(), pull: z.boolean() }).optional(),
});

export type GithubTokens = z.infer<typeof tokenSchema>;
export type GithubUser = z.infer<typeof userSchema>;
export type GithubInstallation = z.infer<typeof installationSchema>;
export type GithubRepository = z.infer<typeof repositorySchema>;

/** Berbicara dengan GitHub atas nama pengguna, jadi hanya melihat yang boleh ia lihat. */
@Injectable()
export class GithubClient {
  constructor(@Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null) {}

  exchangeCode(code: string, codeVerifier: string): Promise<GithubTokens> {
    return this.requestTokens({
      code,
      code_verifier: codeVerifier,
      redirect_uri: this.config?.callbackUrl ?? '',
    });
  }

  /** Refresh token hanya bisa dipakai sekali. Simpan penggantinya. */
  refreshTokens(refreshToken: string): Promise<GithubTokens> {
    return this.requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  async getUser(token: string): Promise<GithubUser> {
    return readBody(await requestApi('/user', token), userSchema);
  }

  /** Hanya instalasi yang bisa diakses pengguna, tanpa yang sedang ditangguhkan. */
  async listInstallations(token: string): Promise<GithubInstallation[]> {
    const installations = await getAllPages(
      '/user/installations',
      token,
      z.object({ total_count: z.number(), installations: z.array(installationSchema) }),
      (page) => page.installations,
    );
    return installations.filter((installation) => !installation.suspended_at);
  }

  listRepositories(token: string, installationId: number): Promise<GithubRepository[]> {
    return getAllPages(
      `/user/installations/${installationId}/repositories`,
      token,
      z.object({ total_count: z.number(), repositories: z.array(repositorySchema) }),
      (page) => page.repositories,
    );
  }

  /** Mengembalikan undefined jika pengguna tidak bisa melihat repositori itu. */
  async findRepository(token: string, fullName: string): Promise<GithubRepository | undefined> {
    const response = await requestApi(`/repos/${fullName}`, token, {
      allowed: [403, 404, 451],
    });
    return response.ok ? readBody(response, repositorySchema) : undefined;
  }

  private async requestTokens(params: Record<string, string>): Promise<GithubTokens> {
    if (!this.config) {
      throw new Error('Integrasi GitHub belum diaktifkan');
    }
    const response = await send(TOKEN_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'User-Agent': 'orbit' },
      body: new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        ...params,
      }),
    });

    // Penolakan dikirim di dalam isi balasan, bisa jadi dengan status 200.
    const body: unknown = await response.json().catch(() => undefined);
    const tokens = tokenSchema.safeParse(body);
    if (tokens.success) {
      return tokens.data;
    }
    const code = tokenErrorSchema.safeParse(body).data?.error ?? `status ${response.status}`;
    if (code === 'bad_refresh_token' || code === 'bad_verification_code') {
      throw new GithubUnauthorizedError(code);
    }
    throw new GithubUnavailableError(`GitHub menolak permintaan token: ${code}`);
  }
}
