import { z } from 'zod';
import { issueStatusSchema } from './issue.js';

export const sprintStatusSchema = z.enum(['planned', 'active', 'closed']);
export type SprintStatus = z.infer<typeof sprintStatusSchema>;

/** `initial` direncanakan sebelum sprint dimulai, `added` masuk setelahnya. */
export const sprintScopeSchema = z.enum(['initial', 'added']);
export type SprintScope = z.infer<typeof sprintScopeSchema>;

/** Dipakai untuk membuat dan mengubah sprint. */
export const sprintInputSchema = z
  .strictObject({
    name: z.string().trim().min(1, 'Nama wajib diisi.').max(80, 'Nama maksimal 80 karakter.'),
    goal: z.string().trim().max(500, 'Tujuan maksimal 500 karakter.').default(''),
    startDate: z.iso.date('Pilih tanggal mulai.'),
    endDate: z.iso.date('Pilih tanggal selesai.'),
  })
  .refine((sprint) => sprint.endDate >= sprint.startDate, {
    path: ['endDate'],
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
  });
export type SprintInput = z.infer<typeof sprintInputSchema>;

export const addSprintIssuesSchema = z.strictObject({
  issueIds: z
    .array(z.uuid())
    .min(1, 'Pilih minimal satu issue.')
    .max(100, 'Maksimal 100 issue sekali tambah.')
    .transform((ids) => [...new Set(ids)]),
});
export type AddSprintIssuesInput = z.infer<typeof addSprintIssuesSchema>;

export const sprintSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  goal: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  status: sprintStatusSchema,
  issueCount: z.number().int(),
  doneCount: z.number().int(),
});
export type Sprint = z.infer<typeof sprintSchema>;

/** Selama sprint berjalan isinya sementara. Setelah ditutup tidak berubah lagi. */
export const sprintReportSchema = z.object({
  sprint: sprintSchema,
  initialCount: z.number().int(),
  addedCount: z.number().int(),
  doneCount: z.number().int(),
  unfinishedCount: z.number().int(),
  issues: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      scope: sprintScopeSchema,
      status: issueStatusSchema,
      /** Perbaikannya sudah digabung, tetapi belum ada keputusan QA. */
      isAwaitingQa: z.boolean(),
    }),
  ),
});
export type SprintReport = z.infer<typeof sprintReportSchema>;
