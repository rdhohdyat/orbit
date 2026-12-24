import { randomInt } from 'node:crypto';
import {
  GithubUnauthorizedError,
  GithubUnavailableError,
} from '../src/modules/github/github-http.js';
import type {
  GithubAppClient,
  GithubPullRequest,
  InstalledRepository,
} from '../src/modules/github/github-app.client.js';
import type {
  GithubClient,
  GithubInstallation,
  GithubRepository,
  GithubTokens,
  GithubUser,
} from '../src/modules/github/github.client.js';

interface FakeAccount extends GithubUser {
  permissions: Map<number, 'admin' | 'read'>;
}

interface FakeRepository {
  id: number;
  full_name: string;
  installationId: number;
}

/** GitHub di dalam memori. Isinya diatur tes, dan kodenya sama dengan `login`. */
export class FakeGithub
  implements Pick<GithubClient, keyof GithubClient>, Pick<GithubAppClient, keyof GithubAppClient>
{
  isDown = false;
  /** Lama menunggu yang diminta saat GitHub sedang mati. */
  retryAfterSeconds?: number;
  refreshCount = 0;
  repositoryRequests = 0;
  private tokenCount = 0;
  private readonly accounts = new Map<string, FakeAccount>();
  private readonly repositories: FakeRepository[] = [];
  private readonly pullRequests = new Map<string, GithubPullRequest>();
  private readonly accessTokens = new Map<string, FakeAccount>();
  private readonly refreshOwners = new Map<string, FakeAccount>();

  /** ID acak, karena database tes tidak dikosongkan di antara dua kali uji. */
  addAccount(): FakeAccount {
    const id = randomId();
    const account: FakeAccount = { id, login: `dev-${id}`, permissions: new Map() };
    this.accounts.set(account.login, account);
    return account;
  }

  addRepository(): FakeRepository {
    const id = randomId();
    const repository = { id, full_name: `studio-pagi/repo-${id}`, installationId: randomId() };
    this.repositories.push(repository);
    return repository;
  }

  /** Meniru pengguna yang mencabut izin Orbit di pengaturan GitHub. */
  revokeTokens(account: FakeAccount): void {
    for (const tokens of [this.accessTokens, this.refreshOwners]) {
      for (const [token, owner] of tokens) {
        if (owner === account) {
          tokens.delete(token);
        }
      }
    }
  }

  /** Meniru GitHub App yang dilepas dari repositori. */
  uninstall(repository: FakeRepository): void {
    this.repositories.splice(this.repositories.indexOf(repository), 1);
  }

  /** Kondisi terbaru PR di GitHub. */
  savePullRequest(
    repository: FakeRepository,
    changes: Partial<GithubPullRequest>,
  ): GithubPullRequest {
    const number = changes.number ?? 1;
    const pullRequest: GithubPullRequest = {
      number,
      title: 'Perbaiki tombol',
      html_url: `https://github.com/${repository.full_name}/pull/${number}`,
      state: 'open',
      draft: false,
      merged_at: null,
      merge_commit_sha: null,
      updated_at: new Date(),
      head: { ref: 'perbaikan', sha: 'a'.repeat(40) },
      base: { repo: { id: repository.id } },
      requested_reviewers: [],
      reviews: [],
      checks: changes.state === 'closed' ? null : [],
      ...changes,
    };
    this.pullRequests.set(`${repository.id}#${number}`, pullRequest);
    return pullRequest;
  }

  async findPullRequest(
    { repositoryId }: { repositoryId: number },
    number: number,
  ): Promise<GithubPullRequest | undefined> {
    this.assertUp();
    return this.pullRequests.get(`${repositoryId}#${number}`);
  }

  async listPullRequests(
    { repositoryId }: { repositoryId: number },
    since: Date | null,
  ): Promise<GithubPullRequest[]> {
    this.assertUp();
    return [...this.pullRequests.values()].filter(
      (item) =>
        item.base.repo.id === repositoryId &&
        (item.state === 'open' || (since !== null && item.updated_at >= since)),
    );
  }

  async listInstalledRepositories(installationId: number): Promise<InstalledRepository[]> {
    this.assertUp();
    return this.repositories
      .filter((repository) => repository.installationId === installationId)
      .map(({ id, full_name }) => ({ id, full_name, default_branch: 'main' }));
  }

  async exchangeCode(code: string): Promise<GithubTokens> {
    const account = this.accounts.get(code);
    if (!account) {
      throw new GithubUnauthorizedError('bad_verification_code');
    }
    return this.issueTokens(account);
  }

  async refreshTokens(refreshToken: string): Promise<GithubTokens> {
    this.refreshCount += 1;
    const account = this.refreshOwners.get(refreshToken);
    if (!account) {
      throw new GithubUnauthorizedError('bad_refresh_token');
    }
    this.revokeTokens(account);
    return this.issueTokens(account);
  }

  async getUser(token: string): Promise<GithubUser> {
    return this.requireAccount(token);
  }

  async listInstallations(token: string): Promise<GithubInstallation[]> {
    const { permissions } = this.requireAccount(token);
    return this.repositories
      .filter((repository) => permissions.has(repository.id))
      .map((repository) => ({ id: repository.installationId }));
  }

  async listRepositories(token: string, installationId: number): Promise<GithubRepository[]> {
    const account = this.requireAccount(token);
    return this.repositories
      .filter((repository) => repository.installationId === installationId)
      .flatMap((repository) => toVisible(repository, account) ?? []);
  }

  async findRepository(token: string, fullName: string): Promise<GithubRepository | undefined> {
    this.repositoryRequests += 1;
    const account = this.requireAccount(token);
    const repository = this.repositories.find((item) => item.full_name === fullName);
    return repository && toVisible(repository, account);
  }

  private assertUp(): void {
    if (this.isDown) {
      throw new GithubUnavailableError('GitHub sedang mati', this.retryAfterSeconds);
    }
  }

  private requireAccount(token: string): FakeAccount {
    this.assertUp();
    const account = this.accessTokens.get(token);
    if (!account) {
      throw new GithubUnauthorizedError('Token GitHub ditolak');
    }
    return account;
  }

  private issueTokens(account: FakeAccount): GithubTokens {
    this.tokenCount += 1;
    const tokens = {
      access_token: `ghu_${this.tokenCount}`,
      expires_in: 28_800,
      refresh_token: `ghr_${this.tokenCount}`,
    };
    this.accessTokens.set(tokens.access_token, account);
    this.refreshOwners.set(tokens.refresh_token, account);
    return tokens;
  }
}

function toVisible(repository: FakeRepository, account: FakeAccount): GithubRepository | undefined {
  const permission = account.permissions.get(repository.id);
  return (
    permission && {
      id: repository.id,
      full_name: repository.full_name,
      default_branch: 'main',
      permissions: { admin: permission === 'admin', pull: true },
    }
  );
}

function randomId(): number {
  // Lebih besar dari batas integer, sama seperti sebagian ID asli.
  return randomInt(2 ** 33, 2 ** 47);
}
