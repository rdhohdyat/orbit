import { z } from 'zod';

/** Parameter yang ditambahkan GitHub saat mengembalikan pengguna ke Orbit. */
export const githubCallbackSchema = z.object({
  state: z.string().optional(),
  code: z.string().optional(),
});
export type GithubCallback = z.infer<typeof githubCallbackSchema>;
