'use client';

import { canManageProjects } from '@orbit/contracts';
import type { Project } from '@orbit/contracts';
import { ProjectGithub } from '@/components/github/project-github';
import { ArchiveProject } from '@/components/project/archive-project';
import { ProjectForm } from '@/components/project/project-form';
import { ProjectMembers } from '@/components/project/project-members';
import { useCurrentProject } from '@/lib/current-project';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/dates';
import { PROJECT_STATUS_LABELS } from '@/lib/labels';

export function ProjectSettings() {
  const { workspace, project, isReadOnly } = useCurrentProject();
  const canEdit = canManageProjects(workspace.role) && !isReadOnly;

  return (
    <div className="max-w-lg space-y-10">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        {project.key}
        <Badge variant="secondary">{PROJECT_STATUS_LABELS[project.status]}</Badge>
      </div>
      {canEdit ? <ProjectForm project={project} /> : <ProjectSummary project={project} />}
      <ProjectMembers projectId={project.id} canEdit={canEdit} />
      <ProjectGithub />
      {canEdit && <ArchiveProject project={project} />}
    </div>
  );
}

function ProjectSummary({ project }: { project: Project }) {
  return (
    <div className="space-y-5 text-sm">
      <p className="whitespace-pre-line">{project.description || 'Belum ada deskripsi.'}</p>
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-muted-foreground">Tanggal mulai</dt>
          <dd>{project.startDate ? formatDate(project.startDate) : 'Belum diatur'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Tenggat</dt>
          <dd>{project.dueDate ? formatDate(project.dueDate) : 'Belum diatur'}</dd>
        </div>
      </dl>
    </div>
  );
}
