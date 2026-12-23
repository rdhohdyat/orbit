import { apiErrorSchema } from '@orbit/contracts';
import type { ZodType } from 'zod';

const REQUEST_TIMEOUT_MS = 10_000;

/** Error dari API dengan pesan yang aman ditampilkan ke pengguna. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/** Mengambil data dari API dan memastikan bentuknya sesuai kontrak. */
export async function apiGet<T>(path: string, schema: ZodType<T>): Promise<T> {
  return schema.parse(await request('GET', path));
}

type WriteMethod = 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Mengirim perubahan yang tidak mengembalikan data. */
export async function apiSend(method: WriteMethod, path: string, body?: unknown): Promise<void> {
  await request(method, path, body);
}

/** Mengirim perubahan dan membaca data hasilnya. */
export async function apiSendAndRead<T>(
  method: WriteMethod,
  path: string,
  body: unknown,
  schema: ZodType<T>,
): Promise<T> {
  return schema.parse(await request(method, path, body));
}

/** Pesan untuk ditampilkan. Error selain dari API tidak ditampilkan mentah. */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : 'Terjadi kesalahan. Muat ulang halaman, lalu coba lagi.';
}

async function request(method: string, path: string, body?: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw unreachableError(0);
  }

  if (response.status === 204) {
    return undefined;
  }

  // Jika API mati, proxy Next.js membalas teks biasa, bukan JSON.
  const data: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    return data;
  }

  const error = apiErrorSchema.safeParse(data);
  if (!error.success) {
    throw unreachableError(response.status);
  }
  throw new ApiRequestError(response.status, error.data.code, error.data.message);
}

function unreachableError(status: number): ApiRequestError {
  return new ApiRequestError(status, 'API_UNREACHABLE', 'API tidak dapat dihubungi.');
}
