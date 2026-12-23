import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GithubClient } from './github.client.js';
import { GithubUnauthorizedError, GithubUnavailableError } from './github-http.js';

const client = new GithubClient({
  clientId: 'client-id',
  clientSecret: 'client-secret',
  callbackUrl: 'http://localhost:3000/api/github/callback',
  privateKey: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey,
  webhookSecret: 'rahasia-webhook',
  encryptionKey: Buffer.alloc(32),
});

/** Mengganti `fetch`, jadi klien asli diuji tanpa memanggil GitHub. */
function stubFetch(reply: (url: string) => Response) {
  const stub = vi.fn<typeof fetch>(async (url) => reply(String(url)));
  vi.stubGlobal('fetch', stub);
  return stub;
}

describe('GithubClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('membaca semua halaman repositori', async () => {
    const stub = stubFetch((url) => {
      const page = Number(new URL(url).searchParams.get('page'));
      const start = (page - 1) * 100;
      const repositories = Array.from({ length: page === 3 ? 50 : 100 }, (_, index) => ({
        id: start + index + 1,
        full_name: `a/${start + index + 1}`,
        default_branch: 'main',
      }));
      return Response.json({ total_count: 250, repositories });
    });

    expect(await client.listRepositories('ghu_1', 7)).toHaveLength(250);
    expect(stub).toHaveBeenCalledTimes(3);
  });

  it('melewati instalasi yang ditangguhkan', async () => {
    stubFetch(() =>
      Response.json({
        total_count: 2,
        installations: [
          { id: 1, suspended_at: null },
          { id: 2, suspended_at: '2026-01-01' },
        ],
      }),
    );
    expect(await client.listInstallations('ghu_1')).toMatchObject([{ id: 1 }]);
  });

  it('membedakan tidak punya akses, token dicabut, dan batas permintaan habis', async () => {
    stubFetch(() => Response.json({}, { status: 404 }));
    expect(await client.findRepository('ghu_1', 'a/b')).toBeUndefined();

    stubFetch(() => Response.json({}, { status: 401 }));
    await expect(client.findRepository('ghu_1', 'a/b')).rejects.toThrow(GithubUnauthorizedError);

    stubFetch(() => Response.json({}, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }));
    await expect(client.findRepository('ghu_1', 'a/b')).rejects.toThrow(GithubUnavailableError);
  });

  it('mengenali penolakan token yang dikirim dengan status 200', async () => {
    stubFetch(() => Response.json({ error: 'bad_refresh_token' }));
    await expect(client.refreshTokens('ghr_1')).rejects.toThrow(GithubUnauthorizedError);

    // Salah pengaturan server bukan alasan untuk menghapus tautan pengguna.
    stubFetch(() => Response.json({ error: 'incorrect_client_credentials' }));
    await expect(client.refreshTokens('ghr_1')).rejects.toThrow(GithubUnavailableError);
  });

  it('mengirim kode bersama pasangan PKCE-nya', async () => {
    const stub = stubFetch(() =>
      Response.json({ access_token: 'ghu_1', expires_in: 28_800, refresh_token: 'ghr_1' }),
    );
    await client.exchangeCode('kode', 'verifier');

    expect(Object.fromEntries(new URLSearchParams(String(stub.mock.calls[0]?.[1]?.body)))).toEqual({
      client_id: 'client-id',
      client_secret: 'client-secret',
      code: 'kode',
      code_verifier: 'verifier',
      redirect_uri: 'http://localhost:3000/api/github/callback',
    });
  });
});
