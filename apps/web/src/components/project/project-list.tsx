'use client';

import {
  PROJECT_PAGE_SIZE,
  canManageProjects,
  listProjectsQuerySchema,
  projectStatusSchema,
} from '@orbit/contracts';
import type { ListProjectsQuery, Project } from '@orbit/contracts';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { CreateProjectDialog } from '@/components/project/create-project-dialog';
import { QueryState } from '@/components/query-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';
import { DEFAULT_PROJECTS_QUERY, useProjects } from '@/lib/projects';

export function ProjectList() {
  const workspace = useCurrentWorkspace();
  const { query, setQuery } = useProjectsQueryFromUrl();
  const projects = useProjects(workspace.id, query);
  const canCreate = canManageProjects(workspace.role);
  const isFiltered = query.search !== '' || query.status !== undefined;

  return (
    <WorkspacePage title="Proyek" actions={canCreate && <CreateProjectDialog />}>
      <ProjectFilters query={query} onChange={setQuery} />
      <QueryState query={projects}>
        {({ items, total }) =>
          items.length > 0 ? (
            <>
              <ul className="divide-y rounded-xl border">
                {items.map((project) => (
                  <ProjectItem
                    key={project.id}
                    project={project}
                    href={`/w/${workspace.id}/p/${project.id}`}
                  />
                ))}
              </ul>
              <Pagination
                page={query.page}
                total={total}
                onChange={(page) => setQuery({ ...query, page })}
              />
            </>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
              {getEmptyMessage(isFiltered, canCreate)}
            </p>
          )
        }
      </QueryState>
    </WorkspacePage>
  );
}

function getEmptyMessage(isFiltered: boolean, canCreate: boolean): string {
  if (isFiltered) {
    return 'Tidak ada proyek yang cocok. Ubah pencarian atau statusnya.';
  }
  return canCreate
    ? 'Belum ada proyek. Klik Buat proyek untuk memulai.'
    : 'Anda belum ditambahkan ke proyek mana pun. Hubungi Owner atau Admin workspace.';
}

/** Pencarian disimpan di URL agar tetap ada saat halaman dimuat ulang atau dibagikan. */
function useProjectsQueryFromUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const parsed = listProjectsQuerySchema.safeParse(Object.fromEntries(useSearchParams()));

  function setQuery(next: ListProjectsQuery) {
    const params = new URLSearchParams();
    if (next.search) {
      params.set('search', next.search);
    }
    if (next.status) {
      params.set('status', next.status);
    }
    if (next.page > 1) {
      params.set('page', String(next.page));
    }
    router.push(params.size > 0 ? `${pathname}?${params}` : pathname);
  }

  return { query: parsed.success ? parsed.data : DEFAULT_PROJECTS_QUERY, setQuery };
}

interface ProjectFiltersProps {
  query: ListProjectsQuery;
  onChange: (query: ListProjectsQuery) => void;
}

function ProjectFilters({ query, onChange }: ProjectFiltersProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  // Mengikuti URL, misalnya saat pengguna menekan tombol kembali di browser.
  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.value = query.search;
    }
  }, [query.search]);

  function applyFilters(form: HTMLFormElement) {
    const { search, status } = Object.fromEntries(new FormData(form));
    onChange(listProjectsQuerySchema.parse({ search, status: status || undefined }));
  }

  return (
    <form
      role="search"
      className="flex flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        applyFilters(event.currentTarget);
      }}
    >
      <Input
        ref={searchRef}
        type="search"
        name="search"
        aria-label="Cari proyek"
        placeholder="Cari nama atau kunci"
        maxLength={80}
        className="h-9 min-w-40 flex-1"
      />
      <NativeSelect
        name="status"
        aria-label="Status proyek"
        value={query.status ?? ''}
        className="[&>select]:h-9"
        onChange={(event) => {
          if (event.currentTarget.form) {
            applyFilters(event.currentTarget.form);
          }
        }}
      >
        <NativeSelectOption value="">Semua yang aktif</NativeSelectOption>
        {projectStatusSchema.options.map((status) => (
          <NativeSelectOption key={status} value={status}>
            {PROJECT_STATUS_LABELS[status]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {/* Di ponsel, tombol cari sudah ada di keyboard. */}
      <Button type="submit" variant="outline" size="lg" className="hidden sm:inline-flex">
        Cari
      </Button>
    </form>
  );
}

function ProjectItem({ project, href }: { project: Project; href: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-4 px-4 py-3.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="w-14 shrink-0 text-sm text-muted-foreground">{project.key}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{project.name}</span>
          {project.description && (
            <span className="block truncate text-sm text-muted-foreground">
              {project.description}
            </span>
          )}
        </span>
        <Badge variant="secondary">{PROJECT_STATUS_LABELS[project.status]}</Badge>
      </Link>
    </li>
  );
}

interface PaginationProps {
  page: number;
  total: number;
  onChange: (page: number) => void;
}

function Pagination({ page, total, onChange }: PaginationProps) {
  const pageCount = Math.ceil(total / PROJECT_PAGE_SIZE);
  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav aria-label="Halaman proyek" className="flex items-center justify-end gap-3 text-sm">
      <span className="text-muted-foreground">
        Halaman {page} dari {pageCount}
      </span>
      <Button variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Sebelumnya
      </Button>
      <Button variant="outline" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        Berikutnya
      </Button>
    </nav>
  );
}
