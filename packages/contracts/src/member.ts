import { z } from 'zod';
import { assignableRoleSchema } from './invitation.js';

export const updateMemberSchema = z.object({ role: assignableRoleSchema });
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

export const transferOwnershipSchema = z.object({ userId: z.uuid() });
export type TransferOwnershipInput = z.infer<typeof transferOwnershipSchema>;
