'use client';

import { dashboardSchema, myIssueSchema } from '@orbit/contracts';
import type { MyIssuesView } from '@orbit/contracts';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet } from './api-client';
import { useCurrentWorkspace } from './current-workspace';
import { workspaceKey } from './workspaces';

/**
 * Kunci untuk ringkasan lintas proyek. Letaknya di bawah `projects`, jadi ikut
 * dimuat ulang saat proyek berubah. Perubahan issue memuatnya ulang lewat
 * `useRefreshIssues`.
 */
export function overviewKey(workspaceId: string) {
  return [...workspaceKey(workspaceId), 'projects', 'overview'] as const;
}

export function useDashboard() {
  const { id } = useCurrentWorkspace();
  return useQuery({
    queryKey: [...overviewKey(id), 'dashboard'],
    queryFn: () => apiGet(`/api/workspaces/${id}/dashboard`, dashboardSchema),
  });
}

export function useMyIssues(view: MyIssuesView) {
  const { id } = useCurrentWorkspace();
  return useQuery({
    queryKey: [...overviewKey(id), 'my-issues', view],
    queryFn: () => apiGet(`/api/workspaces/${id}/my-issues?view=${view}`, z.array(myIssueSchema)),
  });
}
