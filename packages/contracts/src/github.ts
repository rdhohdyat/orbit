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

export const updateConnectionSchema = z.strictObject({ isAutomationEnabled: z.boolean() });
export type UpdateConnectionInput = z.infer<typeof updateConnectionSchema>;

/** Pengaturan milik Orbit, jadi tetap dikirim tanpa izin baca di GitHub. */
const automationFields = { isAutomationEnabled: z.boolean() };

/**
 * Tanpa izin baca di GitHub, API hanya memberi tahu bahwa proyek terhubung.
 * Nama repositorinya tidak ikut dikirim.
 */
export const repositoryConnectionSchema = z.discriminatedUnion('access', [
  z.object({
    ...automationFields,
    access: z.literal('granted'),
    fullName: z.string(),
    url: z.url(),
    defaultBranch: z.string(),
    lastSyncedAt: z.iso.datetime().nullable(),
    /** true jika sebagian aktivitas terakhir belum berhasil diambil. */
    hasSyncFailed: z.boolean(),
    /** Hanya diisi untuk pengguna yang boleh mengelola koneksi. */
    needsReview: z.array(githubReviewItemSchema),
  }),
  z.object({
    ...automationFields,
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

export const pullRequestStateSchema = z.enum(['draft', 'open', 'closed', 'merged']);
export type PullRequestState = z.infer<typeof pullRequestStateSchema>;

export const reviewStateSchema = z.enum(['approved', 'changes_requested']);
export type ReviewState = z.infer<typeof reviewStateSchema>;

const activitySchema = z.object({
  /** Nama branch, SHA commit, atau nomor PR. */
  key: z.string(),
  title: z.string(),
  url: z.url(),
});
export type GithubActivity = z.infer<typeof activitySchema>;

export const checkStateSchema = z.enum(['failed', 'running', 'passed']);
export type CheckState = z.infer<typeof checkStateSchema>;

/** `none` berarti belum ada pemeriksaan untuk commit terbaru. */
export const checksStateSchema = z.enum(['none', ...checkStateSchema.options]);
export type ChecksState = z.infer<typeof checksStateSchema>;

const checkSchema = z.object({
  key: z.string(),
  name: z.string(),
  url: z.url().nullable(),
  state: checkStateSchema,
});
export type PullRequestCheck = z.infer<typeof checkSchema>;

const pullRequestActivitySchema = activitySchema.extend({
  state: pullRequestStateSchema,
  /** null jika belum ada keputusan, atau semua peninjaunya diminta meninjau ulang. */
  reviewState: reviewStateSchema.nullable(),
  reviewers: z.array(z.string()),
  /** Hanya hasil untuk commit terbaru PR. */
  checks: z.object({ state: checksStateSchema, items: z.array(checkSchema) }),
});
export type PullRequestActivity = z.infer<typeof pullRequestActivitySchema>;

export const issueDevelopmentSchema = projectGithubSchema.extend({
  /** null jika proyek belum terhubung atau pengguna tidak boleh membaca repositorinya. */
  activity: z
    .object({
      branches: z.array(activitySchema),
      /** Hanya beberapa commit terbaru. */
      commits: z.array(activitySchema),
      pullRequests: z.array(pullRequestActivitySchema),
      /** Versi yang menunggu keputusan QA. */
      pendingQa: z.object({ pullRequest: z.string(), testedSha: z.string() }).nullable(),
    })
    .nullable(),
});
export type IssueDevelopment = z.infer<typeof issueDevelopmentSchema>;

export const submitQaSchema = z
  .strictObject({
    result: z.enum(['passed', 'failed']),
    reason: z.string().trim().max(500, 'Alasan maksimal 500 karakter.').default(''),
    /** Versi yang dilihat penguji. Ditolak jika sudah ada merge yang lebih baru. */
    testedSha: z.string().min(1),
    version: z.number().int().positive(),
  })
  .refine((input) => input.result === 'passed' || input.reason !== '', {
    path: ['reason'],
    message: 'Tulis alasan mengembalikan issue ini.',
  });
export type SubmitQaInput = z.infer<typeof submitQaSchema>;

/** Hal yang perlu perhatian, dipakai sebagai filter papan sprint. */
export const githubSignalSchema = z.enum([
  'awaiting_review',
  'changes_requested',
  'checks_failed',
  'awaiting_qa',
]);
export type GithubSignal = z.infer<typeof githubSignalSchema>;

/** Ringkasan untuk kartu di papan. */
export const issueGithubSchema = z.object({
  issueId: z.uuid(),
  /** PR yang masih berjalan, atau yang terbaru jika semuanya sudah selesai. */
  pullRequest: pullRequestActivitySchema
    .pick({ key: true, state: true, reviewState: true })
    .extend({ checks: checksStateSchema }),
  signals: z.array(githubSignalSchema),
});
export type IssueGithub = z.infer<typeof issueGithubSchema>;
