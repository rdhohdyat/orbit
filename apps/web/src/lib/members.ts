'use client';

import type { AssignableRole } from '@orbit/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiSend } from './api-client';
import { WORKSPACES_KEY } from './workspaces';

export type MemberChange =
  | { type: 'set-role'; userId: string; role: AssignableRole }
  | { type: 'remove'; userId: string }
  | { type: 'transfer-ownership'; userId: string };

export function useChangeMember(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: MemberChange) => sendChange(workspaceId, change),
    // Peran memengaruhi proyek dan issue yang terlihat, jadi semua data
    // workspace dimuat ulang. Ini juga berlaku saat gagal, karena penyebabnya
    // bisa jadi perubahan dari orang lain.
    onSettled: () => queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY }),
  });
}

function sendChange(workspaceId: string, change: MemberChange): Promise<void> {
  const base = `/api/workspaces/${workspaceId}`;
  switch (change.type) {
    case 'set-role':
      return apiSend('PATCH', `${base}/members/${change.userId}`, { role: change.role });
    case 'remove':
      return apiSend('DELETE', `${base}/members/${change.userId}`);
    case 'transfer-ownership':
      return apiSend('POST', `${base}/transfer-ownership`, { userId: change.userId });
  }
}

export function useLeaveWorkspace(workspaceId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiSend('DELETE', `/api/workspaces/${workspaceId}/members/${userId}`),
    onSuccess: () => {
      router.replace('/');
      return queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY, exact: true });
    },
  });
}
