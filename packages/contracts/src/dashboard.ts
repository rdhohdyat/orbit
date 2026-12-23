import { z } from 'zod';
import { projectSchema } from './project.js';

export const projectProgressSchema = projectSchema
  .pick({ id: true, key: true, name: true, status: true })
  .extend({
    issueCount: z.number().int(),
    doneCount: z.number().int(),
    overdueCount: z.number().int(),
  });
export type ProjectProgress = z.infer<typeof projectProgressSchema>;

/** Berisi semua proyek yang boleh dilihat dan belum diarsipkan. */
export const dashboardSchema = z.object({
  projects: z.array(projectProgressSchema),
  openCount: z.number().int(),
  overdueCount: z.number().int(),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

/** Mengembalikan null jika belum ada issue, karena 0% berarti belum ada yang selesai. */
export function progressPercent(issueCount: number, doneCount: number): number | null {
  if (issueCount === 0) {
    return null;
  }
  // Dibulatkan ke bawah agar 199 dari 200 tidak tampil sebagai 100%.
  return Math.floor((doneCount / issueCount) * 100);
}
