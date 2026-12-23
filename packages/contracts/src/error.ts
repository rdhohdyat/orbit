import { z } from 'zod';

/** Semua error API memakai bentuk ini. `message` aman ditampilkan ke pengguna. */
export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
