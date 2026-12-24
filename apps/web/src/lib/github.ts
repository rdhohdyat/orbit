'use client';

import {
  availableRepositorySchema,
  githubAccountSchema,
  githubAuthorizationSchema,
  issueDevelopmentSchema,
  projectGithubSchema,
} from '@orbit/contracts';
import type { ConnectRepositoryInput, UpdateConnectionInput } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, apiSend, apiSendAndRead } from './api-client';
import { useCurrentProject } from './current-project';
import { workspaceKey } from './workspaces';

const ACCOUNT_KEY = ['github-account'];

export function useGithubAccount() {
  return useQuery({
    queryKey: ACCOUNT_KEY,
    queryFn: () => apiGet('/api/github/account', githubAccountSchema),
  });
}

/** Membuka halaman izin di GitHub, lalu kembali ke `returnTo`. */
export function useLinkGithub(returnTo: string) {
  return useMutation({
    mutationFn: () =>
      apiSendAndRead('POST', '/api/github/authorize', { returnTo }, githubAuthorizationSchema),
    onSuccess: ({ url }) => window.location.assign(url),
  });
}

export function useUnlinkGithub(onUnlinked: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('DELETE', '/api/github/account'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ACCOUNT_KEY });
      onUnlinked();
    },
  });
}

function useGithubScope() {
  const { workspace, project } = useCurrentProject();
  const projectPath = `/api/workspaces/${workspace.id}/projects/${project.id}`;
  return {
    projectPath,
    path: `${projectPath}/github`,
    key: [...workspaceKey(workspace.id), 'projects', project.id, 'github'] as const,
  };
}

export function useProjectGithub() {
  const { path, key } = useGithubScope();
  return useQuery({ queryKey: key, queryFn: () => apiGet(path, projectGithubSchema) });
}

export function useIssueDevelopment(issueId: string) {
  const { projectPath, key } = useGithubScope();
  return useQuery({
    queryKey: [...key, 'development', issueId],
    queryFn: () => apiGet(`${projectPath}/issues/${issueId}/development`, issueDevelopmentSchema),
  });
}

export function useAvailableRepositories() {
  const { path, key } = useGithubScope();
  return useQuery({
    queryKey: [...key, 'repositories'],
    queryFn: () => apiGet(`${path}/repositories`, z.array(availableRepositorySchema)),
  });
}

export function useConnectRepository() {
  const { path, key } = useGithubScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectRepositoryInput) =>
      apiSendAndRead('POST', `${path}/connection`, input, projectGithubSchema),
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
}

export function useUpdateConnection() {
  const { path, key } = useGithubScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateConnectionInput) =>
      apiSendAndRead('PATCH', `${path}/connection`, input, projectGithubSchema),
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
}

export function useSyncRepository() {
  const { path, key } = useGithubScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('POST', `${path}/sync`),
    // Juga saat gagal, karena kegagalannya ikut ditampilkan.
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export function useDisconnectRepository(onDisconnected: () => void) {
  const { path, key } = useGithubScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('DELETE', `${path}/connection`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      onDisconnected();
    },
  });
}
