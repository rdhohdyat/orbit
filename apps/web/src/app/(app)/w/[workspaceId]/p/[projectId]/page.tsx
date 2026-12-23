import type { Metadata } from 'next';
import { ProjectDetails } from '@/components/project/project-details';

export const metadata: Metadata = { title: 'Proyek · Orbit' };

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ProjectDetails key={projectId} projectId={projectId} />;
}
