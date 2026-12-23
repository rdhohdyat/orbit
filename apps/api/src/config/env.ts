import { createPrivateKey } from 'node:crypto';
import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

/** Baris seperti `NAMA=` di .env dianggap belum diisi. */
function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
}

function isPrivateKey(value: string): boolean {
  try {
    return createPrivateKey(Buffer.from(value, 'base64')).asymmetricKeyType === 'rsa';
  } catch {
    return false;
  }
}

const GITHUB_VARIABLES = [
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'GITHUB_PRIVATE_KEY',
  'GITHUB_WEBHOOK_SECRET',
  'TOKEN_ENCRYPTION_KEY',
] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    API_PORT: port.default(4000),
    WEB_ORIGIN: z.url({ protocol: /^https?$/ }),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: port,
    GITHUB_CLIENT_ID: optional(z.string()),
    GITHUB_CLIENT_SECRET: optional(z.string()),
    /** Isi berkas .pem dari GitHub dalam bentuk base64, agar muat di satu baris. */
    GITHUB_PRIVATE_KEY: optional(z.base64().refine(isPrivateKey)),
    GITHUB_WEBHOOK_SECRET: optional(z.string().min(16)),
    /** 32 byte acak dalam bentuk base64. */
    TOKEN_ENCRYPTION_KEY: optional(
      z.base64().refine((value) => Buffer.from(value, 'base64').length === 32),
    ),
  })
  // GitHub boleh dinonaktifkan, tetapi tidak boleh terisi sebagian.
  .superRefine((env, context) => {
    const missing = GITHUB_VARIABLES.filter((name) => env[name] === undefined);
    if (missing.length > 0 && missing.length < GITHUB_VARIABLES.length) {
      for (const name of missing) {
        context.addIssue({ code: 'custom', path: [name] });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Memeriksa environment saat aplikasi mulai. Pesan error hanya menyebut nama
 * variabel, karena nilainya bisa berisi password.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
  throw new Error(`Environment tidak valid atau belum diisi: ${names.join(', ')}`);
}
