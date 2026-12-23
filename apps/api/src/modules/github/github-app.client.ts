import { sign } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { GITHUB_CONFIG } from './github-config.js';
import type { GithubConfig } from './github-config.js';
import { PAGE_SIZE, getAllPages, readBody, requestApi } from './github-http.js';

const installationSchema = z.object({ suspended_at: z.string().nullish() });
const installationTokenSchema = z.object({ token: z.string() });

const repositorySchema = z.object({
  id: z.number(),
  full_name: z.string(),
  default_branch: z.string(),
});
export type InstalledRepository = z.infer<typeof repositorySchema>;

const pullRequestSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.url(),
  state: z.enum(['open', 'closed']),
  draft: z.boolean().default(false),
  merged_at: z.coerce.date().nullable(),
  // Tidak selalu disertakan GitHub.
  merge_commit_sha: z.string().nullish(),
  updated_at: z.coerce.date(),
  head: z.object({ ref: z.string(), sha: z.string() }),
  base: z.object({ repo: z.object({ id: z.number() }) }),
  requested_reviewers: z.array(z.object({ login: z.string() })).default([]),
});
export type GithubPullRequest = z.infer<typeof pullRequestSchema>;

interface RepositoryTarget {
  installationId: number;
  repositoryId: number;
  fullName: string;
}

/**
 * Berbicara dengan GitHub atas nama aplikasi Orbit, tanpa pengguna. Dipakai
 * worker. Jangan memakainya untuk memutuskan apa yang boleh dilihat pengguna.
 */
@Injectable()
export class GithubAppClient {
  constructor(@Inject(GITHUB_CONFIG) private readonly config: GithubConfig | null) {}

  /** Mengembalikan undefined jika PR tidak ada di repositori itu. */
  async findPullRequest(
    repository: RepositoryTarget,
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

  /** Semua PR yang terbuka, ditambah PR yang berubah sejak `since`. */
  async listPullRequests(
    repository: RepositoryTarget,
    since: Date | null,
  ): Promise<GithubPullRequest[]> {
    const token = await this.createInstallationToken(repository.installationId, [
      repository.repositoryId,
    ]);
    const open = await this.listByUpdate(repository.fullName, token, 'open', new Date(0));
    const changed = since ? await this.listByUpdate(repository.fullName, token, 'all', since) : [];
    // PR yang ada di kedua daftar cukup diproses sekali.
    return [...new Map([...open, ...changed].map((item) => [item.number, item])).values()];
  }

  /** Dibaca dari yang terbaru, lalu berhenti begitu mencapai yang lebih lama. */
  private async listByUpdate(
    fullName: string,
    token: string,
    state: 'open' | 'all',
    since: Date,
  ): Promise<GithubPullRequest[]> {
    const recent: GithubPullRequest[] = [];
    for (let number = 1; ; number += 1) {
      const query = `state=${state}&sort=updated&direction=desc&per_page=${PAGE_SIZE}&page=${number}`;
      const response = await requestApi(`/repos/${fullName}/pulls?${query}`, token);
      const page = await readBody(response, z.array(pullRequestSchema));
      const items = page.filter((item) => item.updated_at >= since);
      recent.push(...items);
      if (items.length < PAGE_SIZE) {
        return recent;
      }
    }
  }

  /** Repositori yang masih bisa dibaca Orbit. Kosong jika instalasinya dicabut. */
  async listInstalledRepositories(installationId: number): Promise<InstalledRepository[]> {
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
        repositories: z.array(repositorySchema),
      }),
      (page) => page.repositories,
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
