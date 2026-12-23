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
  let response: Response;
  try {
    response = await fetch(path, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw unreachableError(0);
  }

  // Jika API mati, proxy Next.js membalas teks biasa, bukan JSON.
  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const error = apiErrorSchema.safeParse(body);
    if (!error.success) {
      throw unreachableError(response.status);
    }
    throw new ApiRequestError(response.status, error.data.code, error.data.message);
  }

  return schema.parse(body);
}

function unreachableError(status: number): ApiRequestError {
  return new ApiRequestError(status, 'API_UNREACHABLE', 'API tidak dapat dihubungi.');
}
