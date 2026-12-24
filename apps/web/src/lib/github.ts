'use client';

import {
  availableRepositorySchema,
  githubAccountSchema,
  githubAuthorizationSchema,
  issueDevelopmentSchema,
  issueGithubSchema,
  issueSchema,
  projectGithubSchema,
} from '@orbit/contracts';
import type {
  ConnectRepositoryInput,
  Issue,
  SubmitQaInput,
  UpdateConnectionInput,
} from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, apiSend, apiSendAndRead } from './api-client';
import { useCurrentProject } from './current-project';
import { useProjectScope, useRefreshIssues } from './issues';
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
  return {
    path: `/api/workspaces/${workspace.id}/projects/${project.id}/github`,
    key: [...workspaceKey(workspace.id), 'projects', project.id, 'github'] as const,
  };
}

export function useProjectGithub() {
  const { path, key } = useGithubScope();
  return useQuery({ queryKey: key, queryFn: () => apiGet(path, projectGithubSchema) });
}

/**
 * Keduanya disimpan di bawah kunci issue, karena Menunggu QA ikut berubah saat
 * kartunya berpindah.
 */
export function useIssueGithub() {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'github'],
    queryFn: () => apiGet(`${path}/github/issues`, z.array(issueGithubSchema)),
  });
}

export function useIssueDevelopment(issueId: string) {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'development', issueId],
    queryFn: () => apiGet(`${path}/issues/${issueId}/development`, issueDevelopmentSchema),
  });
}

/** Mencatat keputusan untuk versi yang dilihat penguji. */
export function useSubmitQa(issue: Issue, testedSha: string) {
  const { path } = useProjectScope();
  return useMutation({
    mutationFn: (input: Pick<SubmitQaInput, 'result'> & { reason?: string }) =>
      apiSendAndRead(
        'POST',
        `${path}/issues/${issue.id}/qa`,
        { ...input, testedSha, version: issue.version },
        issueSchema,
      ),
    // Juga saat gagal, karena penyebabnya bisa merge atau keputusan yang lebih baru.
    onSettled: useRefreshIssues(),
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
  const refreshIssues = useRefreshIssues();
  return useMutation({
    mutationFn: (input: ConnectRepositoryInput) =>
      apiSendAndRead('POST', `${path}/connection`, input, projectGithubSchema),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      return refreshIssues();
    },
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
  const refreshIssues = useRefreshIssues();
  return useMutation({
    mutationFn: () => apiSend('POST', `${path}/sync`),
    // Juga saat gagal, karena kegagalannya ikut ditampilkan.
    onSettled: () =>
      Promise.all([queryClient.invalidateQueries({ queryKey: key }), refreshIssues()]),
  });
}

export function useDisconnectRepository(onDisconnected: () => void) {
  const { path, key } = useGithubScope();
  const queryClient = useQueryClient();
  const refreshIssues = useRefreshIssues();
  return useMutation({
    mutationFn: () => apiSend('DELETE', `${path}/connection`),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: key }), refreshIssues()]);
      onDisconnected();
    },
  });
}
