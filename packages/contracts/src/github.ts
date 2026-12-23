import { z } from 'zod';

export const githubAccountSchema = z.object({
  /** false jika server ini belum diberi kredensial GitHub App. */
  isEnabled: z.boolean(),
  /** Nama pengguna GitHub, atau null jika belum ditautkan. */
  login: z.string().nullable(),
});
export type GithubAccount = z.infer<typeof githubAccountSchema>;

export const authorizeGithubSchema = z.strictObject({
  /** Halaman Orbit yang dibuka lagi setelah selesai. Alamat ke situs lain ditolak. */
  returnTo: z.string().regex(/^\/(?!\/)[\w/-]*$/, 'Halaman tujuan tidak valid.'),
});
export type AuthorizeGithubInput = z.infer<typeof authorizeGithubSchema>;

export const githubAuthorizationSchema = z.object({ url: z.url() });
export type GithubAuthorization = z.infer<typeof githubAuthorizationSchema>;

/** Hasil penautan, dikirim lewat parameter `github` di halaman tujuan. */
export const githubLinkResultSchema = z.enum(['linked', 'taken', 'cancelled', 'expired', 'failed']);
export type GithubLinkResult = z.infer<typeof githubLinkResultSchema>;

const githubIdSchema = z.number().int().positive();

export const connectRepositorySchema = z.strictObject({
  installationId: githubIdSchema,
  repositoryId: githubIdSchema,
});
export type ConnectRepositoryInput = z.infer<typeof connectRepositorySchema>;

export const availableRepositorySchema = connectRepositorySchema.extend({ fullName: z.string() });
export type AvailableRepository = z.infer<typeof availableRepositorySchema>;

/** Aktivitas yang tidak ditautkan karena menyebut lebih dari satu issue. */
export const githubReviewItemSchema = z.object({
  type: z.enum(['branch', 'commit', 'pull_request']),
  title: z.string(),
  url: z.url(),
});
export type GithubReviewItem = z.infer<typeof githubReviewItemSchema>;

/**
 * Tanpa izin baca di GitHub, API hanya memberi tahu bahwa proyek terhubung.
 * Nama repositorinya tidak ikut dikirim.
 */
export const repositoryConnectionSchema = z.discriminatedUnion('access', [
  z.object({
    access: z.literal('granted'),
    fullName: z.string(),
    url: z.url(),
    defaultBranch: z.string(),
    /** Hanya diisi untuk pengguna yang boleh mengelola koneksi. */
    needsReview: z.array(githubReviewItemSchema),
  }),
  z.object({
    access: z.literal('denied'),
    reason: z.enum(['account_not_linked', 'no_permission']),
  }),
]);
export type RepositoryConnection = z.infer<typeof repositoryConnectionSchema>;

export const projectGithubSchema = z.object({
  /** null jika proyek belum terhubung ke repositori. */
  connection: repositoryConnectionSchema.nullable(),
  /** true jika koneksi terakhir berhenti karena Orbit kehilangan akses di GitHub. */
  isRevoked: z.boolean(),
});
export type ProjectGithub = z.infer<typeof projectGithubSchema>;
