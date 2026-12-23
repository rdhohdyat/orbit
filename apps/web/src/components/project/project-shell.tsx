'use client';

import { ChartNoAxesColumn, Columns3, Layers, Orbit, Settings } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { QueryState } from '@/components/query-state';
import { SprintBanner } from '@/components/sprint/sprint-banner';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { ProjectContext } from '@/lib/current-project';
import { useProject } from '@/lib/projects';
import { cn } from '@/lib/utils';

/** Judul dan tab yang sama untuk semua halaman satu proyek. */
export function ProjectShell({ projectId, children }: { projectId: string; children: ReactNode }) {
  const workspace = useCurrentWorkspace();
  const query = useProject(workspace.id, projectId);

  return (
    <WorkspacePage
      title={query.isError ? 'Proyek' : (query.data?.name ?? 'Proyek')}
      parent={{ href: `/w/${workspace.id}/projects`, label: 'Semua proyek' }}
      isWide
    >
      <QueryState query={query}>
        {(project) => (
          <ProjectContext value={{ workspace, project, isReadOnly: project.status === 'archived' }}>
            <SprintBanner />
            <ProjectTabs base={`/w/${workspace.id}/p/${project.id}`} />
            {project.status === 'archived' && (
              <p className="rounded-lg bg-muted px-4 py-3 text-sm">
                Proyek ini sudah diarsipkan dan hanya bisa dibaca.
              </p>
            )}
            {children}
          </ProjectContext>
        )}
      </QueryState>
    </WorkspacePage>
  );
}

function ProjectTabs({ base }: { base: string }) {
  return (
    <nav
      aria-label="Halaman proyek"
      className="flex gap-6 overflow-x-auto overflow-y-hidden border-b"
    >
      <Tab href={`${base}/backlog`} icon={Layers} label="Backlog" />
      <Tab href={`${base}/board`} icon={Columns3} label="Board" />
      <Tab href={`${base}/sprint`} icon={Orbit} label="Sprint" />
      <Tab href={`${base}/reports`} icon={ChartNoAxesColumn} label="Laporan" />
      <Tab href={`${base}/settings`} icon={Settings} label="Pengaturan" />
    </nav>
  );
}

function Tab({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  // Filter ikut terbawa saat pindah tab, tetapi panel issue ditutup.
  const params = new URLSearchParams(useSearchParams());
  params.delete('issue');

  return (
    <Link
      href={params.size > 0 ? `${href}?${params}` : href}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center gap-2 border-b-2 border-transparent pb-3 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
        isActive && 'border-primary text-primary hover:text-primary',
      )}
    >
      <Icon aria-hidden className="size-4" />
      {label}
    </Link>
  );
}
