'use client';

import { sprintReportSchema, sprintSchema } from '@orbit/contracts';
import type { SprintInput } from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, apiSend } from './api-client';
import { useProjectScope } from './issues';

/**
 * Disimpan di bawah kunci issue, karena jumlah dan laporan sprint ikut berubah
 * setiap kali issue berubah.
 */
function useSprintScope() {
  const { path, key } = useProjectScope();
  return { path: `${path}/sprints`, issuesKey: key, key: [...key, 'sprints'] as const };
}

export function useSprints() {
  const { path, key } = useSprintScope();
  return useQuery({
    queryKey: key,
    queryFn: () => apiGet(path, z.array(sprintSchema)),
  });
}

export function useActiveSprint() {
  const { data: sprints } = useSprints();
  return sprints?.find((sprint) => sprint.status === 'active');
}

export function useSprintReport(sprintId: string) {
  const { path, key } = useSprintScope();
  return useQuery({
    queryKey: [...key, sprintId, 'report'],
    queryFn: () => apiGet(`${path}/${sprintId}/report`, sprintReportSchema),
  });
}

/** Semua perubahan sprint memuat ulang issue dan sprint di proyek ini. */
function useSprintMutation<Input>(
  send: (path: string, input: Input) => Promise<void>,
  onSuccess?: () => void,
) {
  const { path, issuesKey } = useSprintScope();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => send(path, input),
    onSuccess,
    // Juga saat gagal, karena penyebabnya bisa perubahan dari orang lain.
    onSettled: () => queryClient.invalidateQueries({ queryKey: issuesKey }),
  });
}

/** Membuat sprint baru, atau mengubah yang ada jika `sprintId` diisi. */
export function useSaveSprint(sprintId?: string) {
  return useSprintMutation((path, input: SprintInput) =>
    sprintId ? apiSend('PUT', `${path}/${sprintId}`, input) : apiSend('POST', path, input),
  );
}

export function useAddSprintIssues(sprintId: string) {
  return useSprintMutation((path, issueIds: string[]) =>
    apiSend('POST', `${path}/${sprintId}/issues`, { issueIds }),
  );
}

export function useRemoveSprintIssue(sprintId: string) {
  return useSprintMutation((path, issueId: string) =>
    apiSend('DELETE', `${path}/${sprintId}/issues/${issueId}`),
  );
}

export function useStartSprint(sprintId: string) {
  return useSprintMutation<void>((path) => apiSend('POST', `${path}/${sprintId}/start`));
}

/**
 * `onClosed` diberikan di sini, bukan saat `mutate` dipanggil. Sprint hilang dari
 * halaman setelah data dimuat ulang, dan callback di `mutate` ikut hilang.
 */
export function useCloseSprint(sprintId: string, onClosed: () => void) {
  return useSprintMutation<void>((path) => apiSend('POST', `${path}/${sprintId}/close`), onClosed);
}
