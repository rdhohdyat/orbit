'use client';

import { canManageProjects, progressPercent } from '@orbit/contracts';
import type { ProjectProgress } from '@orbit/contracts';
import Link from 'next/link';
import { IssueProgress } from '@/components/issue/issue-progress';
import { MyIssueList } from '@/components/issue/my-issue-list';
import { CreateProjectDialog } from '@/components/project/create-project-dialog';
import { QueryState } from '@/components/query-state';
import { Stat } from '@/components/stat';
import { TextLink } from '@/components/text-link';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { useDashboard, useMyIssues } from '@/lib/dashboard';
import { getNoProjectsMessage } from '@/lib/labels';

const MY_ISSUES_SHOWN = 5;

export function DashboardPage() {
  const workspace = useCurrentWorkspace();
  const canCreate = canManageProjects(workspace.role);
  const dashboard = useDashboard();

  return (
    <WorkspacePage title="Dashboard" actions={canCreate && <CreateProjectDialog />}>
      <QueryState query={dashboard}>
        {({ projects, openCount, overdueCount }) =>
          projects.length > 0 ? (
            <div className="space-y-8">
              <dl className="grid grid-cols-3 gap-3">
                <Stat label="Proyek" value={projects.length} />
                <Stat label="Belum selesai" value={openCount} />
                <Stat label="Terlambat" value={overdueCount} />
              </dl>
              <MyIssuesSection />
              <section aria-labelledby="progress-heading" className="space-y-3">
                <h2 id="progress-heading" className="font-semibold">
                  Progres proyek
                </h2>
                <ul className="divide-y rounded-xl border">
                  {projects.map((project) => (
                    <ProjectItem
                      key={project.id}
                      project={project}
                      href={`/w/${workspace.id}/p/${project.id}`}
                    />
                  ))}
                </ul>
              </section>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
              {getNoProjectsMessage(canCreate)}
            </p>
          )
        }
      </QueryState>
    </WorkspacePage>
  );
}

function MyIssuesSection() {
  const workspace = useCurrentWorkspace();
  const issues = useMyIssues('open');

  return (
    <section aria-labelledby="my-issues-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id="my-issues-heading" className="font-semibold">
          Issue saya
        </h2>
        <p className="text-sm">
          <TextLink href={`/w/${workspace.id}/my-issues`}>Lihat semua</TextLink>
        </p>
      </div>
      <QueryState query={issues}>
        {(items) =>
          items.length > 0 ? (
            <MyIssueList issues={items.slice(0, MY_ISSUES_SHOWN)} />
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tugas yang menunggu Anda.</p>
          )
        }
      </QueryState>
    </section>
  );
}

function ProjectItem({ project, href }: { project: ProjectProgress; href: string }) {
  const { issueCount, doneCount, overdueCount } = project;
  const percent = progressPercent(issueCount, doneCount);

  return (
    <li>
      <Link
        href={href}
        className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-3.5 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="min-w-0 flex-1 basis-48 font-medium">{project.name}</span>
        {overdueCount > 0 && <span className="text-destructive">{overdueCount} terlambat</span>}
        <IssueProgress issueCount={issueCount} doneCount={doneCount} />
        {percent !== null && <span className="w-10 text-right font-medium">{percent}%</span>}
      </Link>
    </li>
  );
}
