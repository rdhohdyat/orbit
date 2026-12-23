import type { ZodType } from 'zod';

const API_URL = 'https://api.github.com';
const TIMEOUT_MS = 8000;
export const PAGE_SIZE = 100;

/** Token atau kode sudah tidak berlaku. */
export class GithubUnauthorizedError extends Error {}

/** GitHub tidak bisa dihubungi atau membalas dengan cara yang tidak dikenal. */
export class GithubUnavailableError extends Error {
  constructor(
    message: string,
    /** Lama menunggu yang diminta GitHub sebelum mencoba lagi. */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

interface ApiRequest {
  /** Jika diisi, permintaan dikirim sebagai POST. */
  body?: unknown;
  /** Status gagal yang punya arti bagi pemanggil, misalnya 404. */
  allowed?: number[];
}

export async function requestApi(
  path: string,
  token: string,
  { body, allowed = [] }: ApiRequest = {},
): Promise<Response> {
  const response = await send(`${API_URL}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'orbit',
      'X-GitHub-Api-Version': '2026-03-10',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) {
    throw new GithubUnauthorizedError('Token GitHub ditolak');
  }
  // GitHub juga memakai 403 saat batas permintaan habis. Itu bukan soal izin.
  const retryAfterSeconds = readRetryAfter(response.headers);
  if (response.ok || (allowed.includes(response.status) && retryAfterSeconds === undefined)) {
    return response;
  }
  throw new GithubUnavailableError(`GitHub membalas ${response.status}`, retryAfterSeconds);
}

/** GitHub membagi daftar panjang menjadi beberapa halaman. */
export async function getAllPages<Page extends { total_count: number }, Item>(
  path: string,
  token: string,
  schema: ZodType<Page>,
  getItems: (page: Page) => Item[],
): Promise<Item[]> {
  const all: Item[] = [];
  for (let number = 1; ; number += 1) {
    const response = await requestApi(`${path}?per_page=${PAGE_SIZE}&page=${number}`, token);
    const page = await readBody(response, schema);
    const items = getItems(page);
    all.push(...items);
    if (items.length === 0 || all.length >= page.total_count) {
      return all;
    }
  }
}

export async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new GithubUnavailableError('GitHub tidak dapat dihubungi');
  }
}

export async function readBody<T>(response: Response, schema: ZodType<T>): Promise<T> {
  const result = schema.safeParse(await response.json().catch(() => undefined));
  if (!result.success) {
    throw new GithubUnavailableError('Bentuk balasan GitHub tidak dikenal');
  }
  return result.data;
}

/** Mengembalikan undefined jika batas permintaan belum habis. */
function readRetryAfter(headers: Headers): number | undefined {
  const retryAfter = headers.get('retry-after');
  if (retryAfter !== null) {
    return Number(retryAfter) || 60;
  }
  if (headers.get('x-ratelimit-remaining') === '0') {
    const resetAt = Number(headers.get('x-ratelimit-reset')) * 1000;
    return Math.max(Math.ceil((resetAt - Date.now()) / 1000), 60);
  }
  return undefined;
}
