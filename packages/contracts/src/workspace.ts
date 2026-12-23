import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['owner', 'admin', 'member']);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

const workspaceNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama workspace wajib diisi.')
  .max(80, 'Nama workspace maksimal 80 karakter.');

const timezoneSchema = z.string().refine(isTimezone, 'Zona waktu tidak dikenal.');

export const createWorkspaceSchema = z.object({ name: workspaceNameSchema });
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  timezone: timezoneSchema,
});
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;

/** Workspace dari sudut pandang pengguna yang meminta, termasuk perannya. */
export const workspaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  timezone: z.string(),
  role: workspaceRoleSchema,
});
export type Workspace = z.infer<typeof workspaceSchema>;

export const memberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: workspaceRoleSchema,
});
export type Member = z.infer<typeof memberSchema>;

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('id', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
