import { z } from 'zod';
import { emailSchema, tokenSchema } from './auth.js';

/** Peran yang boleh diberikan. Owner hanya berpindah lewat transfer kepemilikan. */
export const assignableRoleSchema = z.enum(['admin', 'member']);
export type AssignableRole = z.infer<typeof assignableRoleSchema>;

export const createInvitationSchema = z.object({
  email: emailSchema,
  role: assignableRoleSchema,
});
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export const invitationTokenSchema = z.object({ token: tokenSchema });
export type InvitationTokenInput = z.infer<typeof invitationTokenSchema>;

/** Undangan yang belum dijawab, dilihat oleh pengelola workspace. */
export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: assignableRoleSchema,
  expiresAt: z.iso.datetime(),
});
export type Invitation = z.infer<typeof invitationSchema>;

/** Undangan yang dilihat oleh penerimanya. */
export const receivedInvitationSchema = z.object({
  workspaceId: z.uuid(),
  workspaceName: z.string(),
  inviterName: z.string(),
  email: z.string(),
  role: assignableRoleSchema,
});
export type ReceivedInvitation = z.infer<typeof receivedInvitationSchema>;
