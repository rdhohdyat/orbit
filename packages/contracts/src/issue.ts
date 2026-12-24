import { z } from 'zod';

export const issueTypeSchema = z.enum(['feature', 'bug', 'task']);
export type IssueType = z.infer<typeof issueTypeSchema>;

export const issueStatusSchema = z.enum(['backlog', 'todo', 'in_progress', 'review', 'done']);
export type IssueStatus = z.infer<typeof issueStatusSchema>;

export const issuePrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);
export type IssuePriority = z.infer<typeof issuePrioritySchema>;

const longTextSchema = z.string().trim().max(10_000, 'Maksimal 10.000 karakter.').default('');

export const issueLabelsSchema = z
  .array(z.string().trim().min(1).max(30, 'Satu label maksimal 30 karakter.'))
  .max(10, 'Maksimal 10 label.');

/** Isian yang bisa diubah pengguna. Form di web juga memakainya. */
export const issueFieldsSchema = z.strictObject({
  type: issueTypeSchema,
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(200, 'Judul maksimal 200 karakter.'),
  description: longTextSchema,
  priority: issuePrioritySchema.default('medium'),
  assigneeId: z.uuid().nullable().default(null),
  // Input tanggal yang kosong di form mengirim teks kosong.
  dueDate: z
    .union([z.iso.date('Tanggal tidak valid.'), z.literal('')])
    .nullable()
    .default(null)
    .transform((value) => value || null),
  labels: issueLabelsSchema.default([]),
  /** Untuk bug. */
  reproSteps: longTextSchema,
  actualResult: longTextSchema,
  expectedResult: longTextSchema,
  /** Untuk feature dan task. */
  acceptanceCriteria: longTextSchema,
});

export const createIssueSchema = issueFieldsSchema
  .extend({
    status: issueStatusSchema.extract(['backlog', 'todo']).default('backlog'),
    /** Diisi jika issue dibuat langsung di dalam sprint yang sedang berjalan. */
    sprintId: z.uuid().nullable().default(null),
  })
  .refine((issue) => issue.sprintId === null || issue.status === 'todo', {
    path: ['status'],
    message: 'Issue baru di sprint aktif harus berstatus Todo.',
  });
export type CreateIssueInput = z.infer<typeof createIssueSchema>;

/** Versi terakhir yang dilihat pengguna. API menolak jika sudah tertinggal. */
const versionSchema = z.number().int().min(1);

/** Status tidak termasuk, karena hanya bisa diubah dengan memindahkan kartu. */
export const updateIssueSchema = issueFieldsSchema.extend({ version: versionSchema });
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;

/**
 * Letak kartu ditentukan oleh kartu di atasnya (`beforeIssueId`) atau di
 * bawahnya (`afterIssueId`). Jika keduanya kosong, kartu ditaruh paling bawah.
 */
export const moveIssueSchema = z.strictObject({
  toStatus: issueStatusSchema,
  beforeIssueId: z.uuid().nullable().default(null),
  afterIssueId: z.uuid().nullable().default(null),
  version: versionSchema,
  reason: z.string().trim().max(500, 'Alasan maksimal 500 karakter.').default(''),
});
export type MoveIssueInput = z.infer<typeof moveIssueSchema>;

export const listIssuesQuerySchema = z.object({
  search: z.string().trim().max(200).default(''),
  type: issueTypeSchema.optional(),
  status: issueStatusSchema.optional(),
  priority: issuePrioritySchema.optional(),
  label: z.string().max(30).optional(),
  /** ID pengguna, atau `none` untuk issue yang belum ditugaskan. */
  assignee: z.union([z.uuid(), z.literal('none')]).optional(),
  due: z.enum(['overdue', 'next_7_days']).optional(),
  /** `active` hanya menampilkan issue di sprint yang sedang berjalan. */
  sprint: z.enum(['active']).optional(),
});
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;

export const personSchema = z.object({ id: z.uuid(), name: z.string() });
export type Person = z.infer<typeof personSchema>;

/** Data secukupnya untuk kartu dan baris tabel. */
export const issueSummarySchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  /** Kode yang dilihat pengguna, misalnya TOK-42. */
  code: z.string(),
  type: issueTypeSchema,
  title: z.string(),
  status: issueStatusSchema,
  priority: issuePrioritySchema,
  assignee: personSchema.nullable(),
  dueDate: z.iso.date().nullable(),
  labels: z.array(z.string()),
  /** Sprint yang belum ditutup. */
  sprint: z
    .object({ id: z.uuid(), name: z.string(), status: z.enum(['planned', 'active']) })
    .nullable(),
  version: z.number().int(),
});
export type IssueSummary = z.infer<typeof issueSummarySchema>;

export const issueSchema = issueSummarySchema.extend({
  description: z.string(),
  reproSteps: z.string(),
  actualResult: z.string(),
  expectedResult: z.string(),
  acceptanceCriteria: z.string(),
  creator: personSchema,
});
export type Issue = z.infer<typeof issueSchema>;

export const issueTransitionSchema = z.object({
  id: z.uuid(),
  fromStatus: issueStatusSchema,
  toStatus: issueStatusSchema,
  /** Kosong jika alasannya berasal dari repositori yang tidak boleh dibaca pengguna. */
  reason: z.string(),
  source: z.enum(['manual', 'sprint_start', 'sprint_close', 'github', 'qa']),
  actor: personSchema,
  createdAt: z.iso.datetime(),
});
export type IssueTransition = z.infer<typeof issueTransitionSchema>;

export const searchIssuesQuerySchema = z.object({ search: z.string().trim().min(1).max(200) });
export type SearchIssuesQuery = z.infer<typeof searchIssuesQuerySchema>;

export const issueSearchResultSchema = issueSummarySchema
  .pick({ id: true, code: true, title: true, type: true, status: true })
  .extend({ projectId: z.uuid(), projectName: z.string() });
export type IssueSearchResult = z.infer<typeof issueSearchResultSchema>;

export const myIssuesQuerySchema = z.object({ view: z.enum(['open', 'done']).default('open') });
export type MyIssuesView = z.infer<typeof myIssuesQuerySchema>['view'];

/** Issue yang ditugaskan kepada pengguna, dari semua proyek yang boleh ia lihat. */
export const myIssueSchema = issueSearchResultSchema.extend({
  priority: issuePrioritySchema,
  dueDate: z.iso.date().nullable(),
});
export type MyIssue = z.infer<typeof myIssueSchema>;
