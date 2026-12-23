'use client';

import { invitationSchema, receivedInvitationSchema, workspaceSchema } from '@orbit/contracts';
import type { CreateInvitationInput } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { apiGet, apiSend, apiSendAndRead } from './api-client';
import { WORKSPACES_KEY, workspaceKey } from './workspaces';

function invitationsKey(workspaceId: string) {
  return [...workspaceKey(workspaceId), 'invitations'];
}

export function useInvitations(workspaceId: string) {
  return useQuery({
    queryKey: invitationsKey(workspaceId),
    queryFn: () => apiGet(`/api/workspaces/${workspaceId}/invitations`, z.array(invitationSchema)),
  });
}

export function useCreateInvitation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInvitationInput) =>
      apiSend('POST', `/api/workspaces/${workspaceId}/invitations`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: invitationsKey(workspaceId) }),
  });
}

export function useResendInvitation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      apiSend('POST', `/api/workspaces/${workspaceId}/invitations/${invitationId}/resend`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: invitationsKey(workspaceId) }),
  });
}

export function useCancelInvitation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      apiSend('DELETE', `/api/workspaces/${workspaceId}/invitations/${invitationId}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: invitationsKey(workspaceId) }),
  });
}

/** Undangan yang diterima lewat email. Memakai POST agar token tidak masuk log server. */
export function useReceivedInvitation(token: string) {
  return useQuery({
    queryKey: ['received-invitation', token],
    queryFn: () =>
      apiSendAndRead('POST', '/api/invitations/view', { token }, receivedInvitationSchema),
  });
}

export function useAcceptInvitation(token: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSendAndRead('POST', '/api/invitations/accept', { token }, workspaceSchema),
    onSuccess: (workspace) => {
      router.replace(`/w/${workspace.id}`);
      return queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY });
    },
  });
}

export function useDeclineInvitation(token: string) {
  return useMutation({
    mutationFn: () => apiSend('POST', '/api/invitations/decline', { token }),
  });
}
