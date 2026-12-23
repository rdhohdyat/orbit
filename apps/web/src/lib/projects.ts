'use client';

import {
  listProjectsQuerySchema,
  memberSchema,
  projectPageSchema,
  projectSchema,
} from '@orbit/contracts';
import type { CreateProjectInput, ListProjectsQuery, UpdateProjectInput } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, apiSend, apiSendAndRead } from './api-client';
import { workspaceKey } from './workspaces';

/** Halaman pertama tanpa pencarian dan filter. */
export const DEFAULT_PROJECTS_QUERY = listProjectsQuerySchema.parse({});

function projectsKey(workspaceId: string) {
  return [...workspaceKey(workspaceId), 'projects'] as const;
}

function projectsPath(workspaceId: string): string {
  return `/api/workspaces/${workspaceId}/projects`;
}

export function useProjects(workspaceId: string, query: ListProjectsQuery) {
  return useQuery({
    queryKey: [...projectsKey(workspaceId), 'list', query],
    queryFn: () => {
      const params = new URLSearchParams({ search: query.search, page: String(query.page) });
      if (query.status) {
        params.set('status', query.status);
      }
      return apiGet(`${projectsPath(workspaceId)}?${params}`, projectPageSchema);
    },
  });
}

export function useProject(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: [...projectsKey(workspaceId), projectId],
    queryFn: () => apiGet(`${projectsPath(workspaceId)}/${projectId}`, projectSchema),
  });
}

export function useProjectMembers(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: [...projectsKey(workspaceId), projectId, 'members'],
    queryFn: () =>
      apiGet(`${projectsPath(workspaceId)}/${projectId}/members`, z.array(memberSchema)),
  });
}

/** Setiap perubahan memuat ulang data proyek, termasuk daftar di sidebar. */
function useRefreshProjects(workspaceId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: projectsKey(workspaceId) });
}

export function useCreateProject(workspaceId: string) {
  const refresh = useRefreshProjects(workspaceId);
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      apiSendAndRead('POST', projectsPath(workspaceId), input, projectSchema),
    onSuccess: refresh,
  });
}

export function useUpdateProject(workspaceId: string, projectId: string) {
  const refresh = useRefreshProjects(workspaceId);
  return useMutation({
    mutationFn: (input: UpdateProjectInput) =>
      apiSendAndRead('PUT', `${projectsPath(workspaceId)}/${projectId}`, input, projectSchema),
    onSuccess: refresh,
  });
}

export function useArchiveProject(workspaceId: string, projectId: string) {
  const refresh = useRefreshProjects(workspaceId);
  return useMutation({
    mutationFn: () => apiSend('POST', `${projectsPath(workspaceId)}/${projectId}/archive`),
    onSuccess: refresh,
  });
}

export function useChangeProjectMember(workspaceId: string, projectId: string) {
  const refresh = useRefreshProjects(workspaceId);
  return useMutation({
    mutationFn: ({ userId, isMember }: { userId: string; isMember: boolean }) =>
      apiSend(
        isMember ? 'PUT' : 'DELETE',
        `${projectsPath(workspaceId)}/${projectId}/members/${userId}`,
      ),
    onSuccess: refresh,
  });
}
