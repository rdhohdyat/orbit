'use client';

import { memberSchema, workspaceSchema } from '@orbit/contracts';
import type { CreateWorkspaceInput, UpdateWorkspaceInput } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, apiSendAndRead } from './api-client';

/**
 * Semua data milik workspace disimpan di bawah kunci yang memuat ID-nya, agar
 * data dua workspace tidak pernah tercampur.
 */
export function workspaceKey(workspaceId: string) {
  return ['workspaces', workspaceId] as const;
}

export const WORKSPACES_KEY = ['workspaces'];

export function useWorkspaces() {
  return useQuery({
    queryKey: WORKSPACES_KEY,
    queryFn: () => apiGet('/api/workspaces', z.array(workspaceSchema)),
  });
}

export function useWorkspace(workspaceId: string) {
  return useQuery({
    queryKey: workspaceKey(workspaceId),
    queryFn: () => apiGet(`/api/workspaces/${workspaceId}`, workspaceSchema),
  });
}

export function useWorkspaceMembers(workspaceId: string) {
  return useQuery({
    queryKey: [...workspaceKey(workspaceId), 'members'],
    queryFn: () => apiGet(`/api/workspaces/${workspaceId}/members`, z.array(memberSchema)),
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) =>
      apiSendAndRead('POST', '/api/workspaces', input, workspaceSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY, exact: true }),
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceInput) =>
      apiSendAndRead('PUT', `/api/workspaces/${workspaceId}`, input, workspaceSchema),
    onSuccess: (workspace) => {
      queryClient.setQueryData(workspaceKey(workspaceId), workspace);
      return queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY, exact: true });
    },
  });
}
