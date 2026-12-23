'use client';

import {
  issueSchema,
  issueSearchResultSchema,
  issueSummarySchema,
  issueTransitionSchema,
  personSchema,
} from '@orbit/contracts';
import type {
  CreateIssueInput,
  Issue,
  IssueStatus,
  IssueSummary,
  ListIssuesQuery,
  UpdateIssueInput,
} from '@orbit/contracts';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useCurrentProject } from './current-project';
import { apiGet, apiSend, apiSendAndRead } from './api-client';
import { overviewKey } from './dashboard';
import { workspaceKey } from './workspaces';

/** Alamat API dan kunci cache untuk proyek yang sedang dibuka. */
export function useProjectScope() {
  const { workspace, project } = useCurrentProject();
  return {
    path: `/api/workspaces/${workspace.id}/projects/${project.id}`,
    key: [...workspaceKey(workspace.id), 'projects', project.id, 'issues'] as const,
  };
}

/** Memuat ulang data proyek ini beserta dashboard dan Issue saya. */
export function useRefreshIssues() {
  const { workspace } = useCurrentProject();
  const { key } = useProjectScope();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: overviewKey(workspace.id) }),
    ]);
}

export function useIssues(query: ListIssuesQuery) {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'list', query],
    queryFn: () => apiGet(`${path}/issues?${toSearchParams(query)}`, z.array(issueSummarySchema)),
  });
}

export function useIssue(number: number) {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'detail', number],
    queryFn: () => apiGet(`${path}/issues/by-number/${number}`, issueSchema),
  });
}

export function useIssueTransitions(issueId: string) {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'transitions', issueId],
    queryFn: () => apiGet(`${path}/issues/${issueId}/transitions`, z.array(issueTransitionSchema)),
  });
}

export function useAssignees() {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'assignees'],
    queryFn: () => apiGet(`${path}/assignees`, z.array(personSchema)),
  });
}

export function useLabels() {
  const { path, key } = useProjectScope();
  return useQuery({
    queryKey: [...key, 'labels'],
    queryFn: () => apiGet(`${path}/labels`, z.array(z.string())),
  });
}

export function useIssueSearch(workspaceId: string, search: string) {
  return useQuery({
    queryKey: [...workspaceKey(workspaceId), 'issue-search', search],
    queryFn: () =>
      apiGet(
        `/api/workspaces/${workspaceId}/issue-search?${new URLSearchParams({ search })}`,
        z.array(issueSearchResultSchema),
      ),
    enabled: search !== '',
  });
}

export function useCreateIssue() {
  const { path } = useProjectScope();
  const refresh = useRefreshIssues();
  return useMutation({
    mutationFn: (input: CreateIssueInput) =>
      apiSendAndRead('POST', `${path}/issues`, input, issueSchema),
    onSuccess: refresh,
  });
}

export function useUpdateIssue(issue: Issue) {
  const { path, key } = useProjectScope();
  const queryClient = useQueryClient();
  const refresh = useRefreshIssues();
  return useMutation({
    mutationFn: (input: UpdateIssueInput) =>
      apiSendAndRead('PUT', `${path}/issues/${issue.id}`, input, issueSchema),
    onSuccess: (saved) => queryClient.setQueryData([...key, 'detail', saved.number], saved),
    // Juga saat gagal, karena penyebabnya bisa perubahan dari orang lain.
    onSettled: refresh,
  });
}

export function useDeleteIssue(issue: Issue) {
  const { workspace } = useCurrentProject();
  const { path, key } = useProjectScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('DELETE', `${path}/issues/${issue.id}`),
    onSuccess: () => {
      // Panel masih terbuka sesaat, jadi detailnya tidak ikut dimuat ulang.
      void queryClient.invalidateQueries({
        queryKey: key,
        predicate: (query) => !query.queryKey.includes('detail'),
      });
      void queryClient.invalidateQueries({ queryKey: overviewKey(workspace.id) });
    },
  });
}

export interface IssueMove {
  issue: IssueSummary;
  toStatus: IssueStatus;
  beforeIssueId?: string | null;
  afterIssueId?: string | null;
  reason?: string;
}

/**
 * Memindahkan kartu di layar lebih dulu, lalu menyimpannya. Jika API menolak,
 * kartu kembali ke tempat semula.
 */
export function useMoveIssue() {
  const { path, key } = useProjectScope();
  const queryClient = useQueryClient();
  const refresh = useRefreshIssues();
  const lists = { queryKey: [...key, 'list'] };

  return useMutation({
    mutationKey: [...key, 'move'],
    mutationFn: ({ issue, ...move }: IssueMove) =>
      apiSendAndRead(
        'POST',
        `${path}/issues/${issue.id}/move`,
        { ...move, version: issue.version },
        issueSchema,
      ),
    onMutate: async (move) => {
      // Data yang masih dimuat bisa menimpa hasil sementara ini.
      await queryClient.cancelQueries(lists);
      const previous = queryClient.getQueriesData<IssueSummary[]>(lists);
      queryClient.setQueriesData<IssueSummary[]>(
        lists,
        (issues) => issues && applyMove(issues, move),
      );
      return { previous };
    },
    onError: (_error, _move, context) => {
      for (const [queryKey, issues] of context?.previous ?? []) {
        queryClient.setQueryData(queryKey, issues);
      }
    },
    onSuccess: (moved) => queryClient.setQueryData([...key, 'detail', moved.number], moved),
    onSettled: refresh,
  });
}

/**
 * Tetap `true` saat pengguna pindah dari Backlog ke Board sebelum perpindahan
 * selesai disimpan. Tanpa ini, perpindahan berikutnya memakai versi lama.
 */
export function useIsMovingIssue(): boolean {
  const { key } = useProjectScope();
  return useIsMutating({ mutationKey: [...key, 'move'] }) > 0;
}

function applyMove(issues: IssueSummary[], move: IssueMove): IssueSummary[] {
  if (!issues.some((issue) => issue.id === move.issue.id)) {
    return issues;
  }
  const others = issues.filter((issue) => issue.id !== move.issue.id);
  const beforeIndex = others.findIndex((issue) => issue.id === move.beforeIssueId);
  const afterIndex = others.findIndex((issue) => issue.id === move.afterIssueId);

  let index = others.length;
  if (beforeIndex !== -1) {
    index = beforeIndex + 1;
  } else if (afterIndex !== -1) {
    index = afterIndex;
  }
  return others.toSpliced(index, 0, { ...move.issue, status: move.toStatus });
}

/** Hanya memuat filter yang diisi. */
export function toSearchParams(query: ListIssuesQuery): URLSearchParams {
  const entries = Object.entries(query).filter(([, value]) => Boolean(value));
  return new URLSearchParams(entries.map(([name, value]) => [name, String(value)]));
}
