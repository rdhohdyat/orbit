import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  API_PORT: port.default(4000),
  WEB_ORIGIN: z.url({ protocol: /^https?$/ }),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: port,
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
