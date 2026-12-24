'use client';

import { githubSignalSchema, listIssuesQuerySchema } from '@orbit/contracts';
import type { GithubSignal, IssueSearchResult, ListIssuesQuery } from '@orbit/contracts';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toSearchParams } from './issues';

/**
 * Filter, issue yang terbuka, dan jenis tampilan disimpan di URL. Karena itu
 * semuanya bertahan saat halaman dimuat ulang dan tautannya bisa dibagikan.
 */
export function useIssueFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const parsed = listIssuesQuerySchema.safeParse(Object.fromEntries(searchParams));

  function setFilters(next: ListIssuesQuery) {
    const params = toSearchParams(next);
    for (const name of ['view', 'issue', 'sprint', 'github']) {
      const value = searchParams.get(name);
      if (value) {
        params.set(name, value);
      }
    }
    router.replace(`${pathname}?${params}`, { scroll: false });
  }

  return {
    filters: parsed.success ? parsed.data : listIssuesQuerySchema.parse({}),
    setFilters,
  };
}

/** Saringan dari angka di spanduk sprint. */
export function useGithubFilter(): GithubSignal | null {
  return githubSignalSchema.safeParse(useSearchParams().get('github')).data ?? null;
}

/** Membuka issue di proyeknya, dari halaman mana pun di workspace. */
export function issueHref(
  workspaceId: string,
  { projectId, status, code }: Pick<IssueSearchResult, 'projectId' | 'status' | 'code'>,
): string {
  const page = status === 'backlog' ? 'backlog' : 'board';
  return `/w/${workspaceId}/p/${projectId}/${page}?issue=${code}`;
}

/** Membuat tautan ke halaman yang sama dengan satu parameter diganti atau dihapus. */
export function useHrefWith(name: 'issue' | 'view' | 'sprint') {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (value: string | null): string => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(name, value);
    } else {
      params.delete(name);
    }
    return params.size > 0 ? `${pathname}?${params}` : pathname;
  };
}
