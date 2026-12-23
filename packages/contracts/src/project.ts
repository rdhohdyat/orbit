import { z } from 'zod';

const editableProjectStatusSchema = z.enum(['planning', 'in_progress', 'on_hold', 'completed']);
export const projectStatusSchema = z.enum([...editableProjectStatusSchema.options, 'archived']);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

const projectKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Pakai 2–10 huruf atau angka, diawali huruf. Contoh: TOK.');

const projectNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama proyek wajib diisi.')
  .max(80, 'Nama proyek maksimal 80 karakter.');

const descriptionSchema = z.string().trim().max(2000, 'Deskripsi maksimal 2.000 karakter.');

// Input tanggal yang kosong di form mengirim teks kosong.
const optionalDateSchema = z
  .union([z.iso.date('Tanggal tidak valid.'), z.literal('')])
  .nullable()
  .transform((value) => value || null);

/** Kunci tidak bisa diubah setelah dibuat karena menjadi bagian kode issue. */
export const createProjectSchema = z.object({
  key: projectKeySchema,
  name: projectNameSchema,
  description: descriptionSchema.default(''),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .strictObject({
    name: projectNameSchema,
    description: descriptionSchema,
    status: editableProjectStatusSchema,
    startDate: optionalDateSchema,
    dueDate: optionalDateSchema,
  })
  .refine((value) => !value.startDate || !value.dueDate || value.dueDate >= value.startDate, {
    path: ['dueDate'],
    message: 'Tenggat tidak boleh sebelum tanggal mulai.',
  });
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const PROJECT_PAGE_SIZE = 20;

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(80).default(''),
  /** Tanpa status, daftar berisi semua proyek yang belum diarsipkan. */
  status: projectStatusSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const projectSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  description: z.string(),
  status: projectStatusSchema,
  startDate: z.iso.date().nullable(),
  dueDate: z.iso.date().nullable(),
});
export type Project = z.infer<typeof projectSchema>;

export const projectPageSchema = z.object({
  items: z.array(projectSchema),
  /** Jumlah semua proyek yang cocok, bukan hanya di halaman ini. */
  total: z.number().int(),
});
export type ProjectPage = z.infer<typeof projectPageSchema>;
