'use client';

import { canManageProjects } from '@orbit/contracts';
import type { Project } from '@orbit/contracts';
import { ArchiveProject } from '@/components/project/archive-project';
import { ProjectForm } from '@/components/project/project-form';
import { ProjectMembers } from '@/components/project/project-members';
import { QueryState } from '@/components/query-state';
import { Badge } from '@/components/ui/badge';
import { WorkspacePage } from '@/components/workspace/workspace-page';
import { useCurrentWorkspace } from '@/components/workspace/workspace-shell';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';
import { useProject } from '@/lib/projects';

export function ProjectDetails({ projectId }: { projectId: string }) {
  const workspace = useCurrentWorkspace();
  const query = useProject(workspace.id, projectId);

  return (
    <WorkspacePage
      title={query.isError ? 'Proyek' : (query.data?.name ?? 'Proyek')}
      parent={{ href: `/w/${workspace.id}`, label: 'Semua proyek' }}
    >
      <QueryState query={query}>
        {(project) => {
          const canEdit = canManageProjects(workspace.role) && project.status !== 'archived';
          return (
            <div className="max-w-lg space-y-10">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                {project.key}
                <Badge variant="secondary">{PROJECT_STATUS_LABELS[project.status]}</Badge>
              </div>
              {canEdit ? <ProjectForm project={project} /> : <ProjectSummary project={project} />}
              <ProjectMembers projectId={project.id} canEdit={canEdit} />
              {canEdit && <ArchiveProject project={project} />}
            </div>
          );
        }}
      </QueryState>
    </WorkspacePage>
  );
}

function ProjectSummary({ project }: { project: Project }) {
  return (
    <div className="space-y-5 text-sm">
      {project.status === 'archived' && (
        <p className="rounded-lg bg-muted px-4 py-3">
          Proyek ini sudah diarsipkan dan hanya bisa dibaca.
        </p>
      )}
      <p className="whitespace-pre-line">{project.description || 'Belum ada deskripsi.'}</p>
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-muted-foreground">Tanggal mulai</dt>
          <dd>{formatDate(project.startDate)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Tenggat</dt>
          <dd>{formatDate(project.dueDate)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Tanggal tanpa jam dibaca sebagai UTC agar tidak bergeser sehari. */
function formatDate(date: string | null): string {
  if (!date) {
    return 'Belum diatur';
  }
  return new Intl.DateTimeFormat('id', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(date),
  );
}
