import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { ZodType } from 'zod';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';

const API_URL = 'https://api.github.com';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const TIMEOUT_MS = 8000;
const PAGE_SIZE = 100;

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

/** Token atau kode sudah tidak berlaku. Pengguna harus menautkan akunnya lagi. */
export class GithubUnauthorizedError extends Error {}

/** GitHub tidak bisa dihubungi atau membalas dengan cara yang tidak dikenal. */
export class GithubUnavailableError extends Error {}

/** Satu-satunya tempat yang berbicara langsung dengan GitHub. */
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
    return readBody(await this.get('/user', token), userSchema);
  }

  /** Hanya instalasi yang bisa diakses pengguna, tanpa yang sedang ditangguhkan. */
  async listInstallations(token: string): Promise<GithubInstallation[]> {
    const installations = await this.getAllPages(
      '/user/installations',
      token,
      z.object({ total_count: z.number(), installations: z.array(installationSchema) }),
      (page) => page.installations,
    );
    return installations.filter((installation) => !installation.suspended_at);
  }

  listRepositories(token: string, installationId: number): Promise<GithubRepository[]> {
    return this.getAllPages(
      `/user/installations/${installationId}/repositories`,
      token,
      z.object({ total_count: z.number(), repositories: z.array(repositorySchema) }),
      (page) => page.repositories,
    );
  }

  /** Mengembalikan undefined jika pengguna tidak bisa melihat repositori itu. */
  async findRepository(token: string, fullName: string): Promise<GithubRepository | undefined> {
    const response = await this.get(`/repos/${fullName}`, token, [403, 404, 451]);
    return response.ok ? readBody(response, repositorySchema) : undefined;
  }

  private async getAllPages<Page extends { total_count: number }, Item>(
    path: string,
    token: string,
    schema: ZodType<Page>,
    getItems: (page: Page) => Item[],
  ): Promise<Item[]> {
    const all: Item[] = [];
    for (let number = 1; ; number += 1) {
      const response = await this.get(`${path}?per_page=${PAGE_SIZE}&page=${number}`, token);
      const page = await readBody(response, schema);
      const items = getItems(page);
      all.push(...items);
      if (items.length === 0 || all.length >= page.total_count) {
        return all;
      }
    }
  }

  private async get(path: string, token: string, allowed: number[] = []): Promise<Response> {
    const response = await send(`${API_URL}${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'orbit',
        'X-GitHub-Api-Version': '2026-03-10',
      },
    });
    if (response.status === 401) {
      throw new GithubUnauthorizedError('Token GitHub ditolak');
    }
    // GitHub juga memakai 403 saat batas permintaan habis. Itu bukan soal izin.
    const isLimited =
      response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after');
    if (response.ok || (allowed.includes(response.status) && !isLimited)) {
      return response;
    }
    throw new GithubUnavailableError(`GitHub membalas ${response.status}`);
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

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new GithubUnavailableError('GitHub tidak dapat dihubungi');
  }
}

async function readBody<T>(response: Response, schema: ZodType<T>): Promise<T> {
  const result = schema.safeParse(await response.json().catch(() => undefined));
  if (!result.success) {
    throw new GithubUnavailableError('Bentuk balasan GitHub tidak dikenal');
  }
  return result.data;
}
