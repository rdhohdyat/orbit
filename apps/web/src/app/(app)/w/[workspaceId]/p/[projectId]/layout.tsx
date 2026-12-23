import type { ReactNode } from 'react';
import { ProjectShell } from '@/components/project/project-shell';

interface ProjectLayoutProps {
  params: Promise<{ projectId: string }>;
  children: ReactNode;
}

export default async function ProjectLayout({ params, children }: ProjectLayoutProps) {
  const { projectId } = await params;
  return (
    <ProjectShell key={projectId} projectId={projectId}>
      {children}
    </ProjectShell>
  );
}
