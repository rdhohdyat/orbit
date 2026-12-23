import { sign } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import { getAllPages, readBody, requestApi } from './github-http.js';

const installationSchema = z.object({ suspended_at: z.string().nullish() });
const installationTokenSchema = z.object({ token: z.string() });

const pullRequestSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.url(),
  state: z.enum(['open', 'closed']),
  draft: z.boolean().default(false),
  merged_at: z.coerce.date().nullable(),
  merge_commit_sha: z.string().nullable(),
  updated_at: z.coerce.date(),
  head: z.object({ ref: z.string(), sha: z.string() }),
  base: z.object({ repo: z.object({ id: z.number() }) }),
  requested_reviewers: z.array(z.object({ login: z.string() })).default([]),
});
export type GithubPullRequest = z.infer<typeof pullRequestSchema>;

/**
 * Berbicara dengan GitHub atas nama aplikasi Orbit, tanpa pengguna. Dipakai
 * worker. Jangan memakainya untuk memutuskan apa yang boleh dilihat pengguna.
 */
@Injectable()
export class GithubAppClient {
  constructor(@Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null) {}

  /** Mengembalikan undefined jika PR tidak ada di repositori itu. */
  async findPullRequest(
    repository: { installationId: number; repositoryId: number; fullName: string },
    number: number,
  ): Promise<GithubPullRequest | undefined> {
    const token = await this.createInstallationToken(repository.installationId, [
      repository.repositoryId,
    ]);
    const response = await requestApi(`/repos/${repository.fullName}/pulls/${number}`, token, {
      allowed: [404],
    });
    if (!response.ok) {
      return undefined;
    }
    const pullRequest = await readBody(response, pullRequestSchema);
    // Nama lama bisa dipakai lagi oleh repositori lain, sedangkan ID tidak.
    return pullRequest.base.repo.id === repository.repositoryId ? pullRequest : undefined;
  }

  /** Repositori yang masih bisa dibaca Orbit. Kosong jika instalasinya dicabut. */
  async listRepositoryIds(installationId: number): Promise<number[]> {
    const response = await requestApi(`/app/installations/${installationId}`, this.createJwt(), {
      allowed: [404],
    });
    if (!response.ok || (await readBody(response, installationSchema)).suspended_at) {
      return [];
    }
    return getAllPages(
      '/installation/repositories',
      await this.createInstallationToken(installationId),
      z.object({
        total_count: z.number(),
        repositories: z.array(z.object({ id: z.number() })),
      }),
      (page) => page.repositories.map((repository) => repository.id),
    );
  }

  /** Token berlaku satu jam. Dibatasi ke repositori yang sedang diproses saja. */
  private async createInstallationToken(
    installationId: number,
    repositoryIds?: number[],
  ): Promise<string> {
    const response = await requestApi(
      `/app/installations/${installationId}/access_tokens`,
      this.createJwt(),
      { body: { repository_ids: repositoryIds } },
    );
    return (await readBody(response, installationTokenSchema)).token;
  }

  /** Tanda pengenal aplikasi yang ditandatangani dengan private key. */
  private createJwt(): string {
    if (!this.config) {
      throw new Error('Integrasi GitHub belum diaktifkan');
    }
    const now = Math.floor(Date.now() / 1000);
    const content = [
      { alg: 'RS256', typ: 'JWT' },
      // Dimundurkan satu menit untuk berjaga-jaga jika jam server terlalu cepat.
      { iss: this.config.clientId, iat: now - 60, exp: now + 5 * 60 },
    ]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.');
    const signature = sign('sha256', Buffer.from(content), this.config.privateKey);
    return `${content}.${signature.toString('base64url')}`;
  }
}
