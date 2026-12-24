import { generateKeyPairSync, verify } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GithubAppClient } from './github-app.client.js';
import { GithubUnavailableError } from './github-http.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const client = new GithubAppClient({
  clientId: 'client-id',
  clientSecret: 'client-secret',
  callbackUrl: 'http://localhost:3000/api/github/callback',
  privateKey,
  webhookSecret: 'rahasia-webhook',
  encryptionKey: Buffer.alloc(32),
});
const repository = { installationId: 7, repositoryId: 42, fullName: 'a/b' };

function stubFetch(reply: (path: string) => Response) {
  const stub = vi.fn<typeof fetch>(async (url) => reply(new URL(String(url)).pathname));
  vi.stubGlobal('fetch', stub);
  return stub;
}

function readHeader(init: RequestInit | undefined): string {
  return new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '') ?? '';
}

/** Balasan kosong untuk review dan checks. */
function readDetails(path: string): unknown {
  if (path.endsWith('/check-runs')) {
    return { total_count: 0, check_runs: [] };
  }
  return path.endsWith('/reviews') ? [] : undefined;
}

function pullRequest(repositoryId: number) {
  return {
    number: 1,
    title: 'TOK-42',
    html_url: 'https://github.com/a/b/pull/1',
    state: 'open',
    merged_at: null,
    updated_at: '2026-12-01T10:00:00Z',
    head: { ref: 'main', sha: 'abc' },
    base: { repo: { id: repositoryId } },
  };
}

describe('GithubAppClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('menukar JWT yang sah dengan token untuk satu repositori saja', async () => {
    const stub = stubFetch((path) =>
      path.endsWith('/access_tokens')
        ? Response.json({ token: 'ghs_1' }, { status: 201 })
        : Response.json(readDetails(path) ?? pullRequest(42)),
    );
    expect(await client.findPullRequest(repository, 1)).toMatchObject({ title: 'TOK-42' });

    const [tokenCall, pullCall] = stub.mock.calls;
    expect(tokenCall?.[1]?.body).toBe('{"repository_ids":[42]}');
    const [header = '', payload = '', signature = ''] = readHeader(tokenCall?.[1]).split('.');
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${payload}`),
        publicKey,
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    expect(claims.iss).toBe('client-id');
    // GitHub menolak JWT yang berlaku lebih dari 10 menit.
    expect(claims.exp - claims.iat).toBeLessThanOrEqual(600);
    expect(readHeader(pullCall?.[1])).toBe('ghs_1');
  });

  it('PR terbuka dibaca bersama semua review dan checks-nya', async () => {
    const review = { user: null, state: 'approved' };
    const checkRun = { id: 1, name: 'tes', status: 'queued', conclusion: null, html_url: null };
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (input) => {
        const { pathname, searchParams } = new URL(String(input));
        if (pathname.endsWith('/access_tokens')) {
          return Response.json({ token: 'ghs_1' });
        }
        if (pathname.endsWith('/check-runs')) {
          return Response.json({ total_count: 1, check_runs: [checkRun] });
        }
        if (pathname.endsWith('/reviews')) {
          return Response.json(Array(searchParams.get('page') === '1' ? 100 : 1).fill(review));
        }
        return Response.json(pullRequest(42));
      }),
    );
    const found = await client.findPullRequest(repository, 1);
    expect(found?.reviews).toHaveLength(101);
    expect(found?.reviews[0]?.state).toBe('APPROVED');
    expect(found?.checks).toEqual([checkRun]);
  });

  it('menolak PR dari repositori lain yang memakai nama yang sama', async () => {
    stubFetch((path) =>
      Response.json(path.endsWith('/access_tokens') ? { token: 'ghs_1' } : pullRequest(99)),
    );
    expect(await client.findPullRequest(repository, 1)).toBeUndefined();
  });

  it('sinkronisasi berhenti di PR yang lebih lama dari batasnya', async () => {
    const all = Array.from({ length: 150 }, (_, index) => ({
      ...pullRequest(42),
      number: 150 - index,
      state: index === 0 ? 'open' : 'closed',
      updated_at: new Date(Date.UTC(2026, 0, 150 - index)).toISOString(),
    }));
    const requests: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (input) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith('/access_tokens')) {
          return Response.json({ token: 'ghs_1' });
        }
        const details = readDetails(url.pathname);
        if (details) {
          return Response.json(details);
        }
        requests.push(`${url.searchParams.get('state')} ${url.searchParams.get('page')}`);
        const start = (Number(url.searchParams.get('page')) - 1) * 100;
        const matching = url.searchParams.get('state') === 'open' ? all.slice(0, 1) : all;
        return Response.json(matching.slice(start, start + 100));
      }),
    );

    const since = new Date(Date.UTC(2026, 0, 141));
    const found = await client.listPullRequests(repository, since);
    expect(found.map((item) => item.number)).toEqual([
      150, 149, 148, 147, 146, 145, 144, 143, 142, 141,
    ]);
    expect(requests).toEqual(['open 1', 'all 1']);

    await client.listPullRequests(repository, new Date(0));
    expect(requests.slice(2)).toEqual(['open 1', 'all 1', 'all 2']);
  });

  it('instalasi yang dihapus atau ditangguhkan tidak punya repositori', async () => {
    stubFetch(() => Response.json({}, { status: 404 }));
    expect(await client.listInstalledRepositories(7)).toEqual([]);
    stubFetch(() => Response.json({ suspended_at: '2026-12-01T10:00:00Z' }));
    expect(await client.listInstalledRepositories(7)).toEqual([]);

    stubFetch(() => Response.json({}, { status: 500 }));
    await expect(client.listInstalledRepositories(7)).rejects.toThrow(GithubUnavailableError);
  });

  it('meneruskan lama menunggu yang diminta GitHub', async () => {
    stubFetch(() => Response.json({}, { status: 403, headers: { 'retry-after': '120' } }));
    await expect(client.listInstalledRepositories(7)).rejects.toMatchObject({
      retryAfterSeconds: 120,
    });

    const reset = String(Math.floor(Date.now() / 1000) + 600);
    const headers = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset };
    stubFetch(() => Response.json({}, { status: 404, headers }));
    const error = await client.listInstalledRepositories(7).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(GithubUnavailableError);
    expect((error as GithubUnavailableError).retryAfterSeconds).toBeGreaterThan(590);
  });
});
