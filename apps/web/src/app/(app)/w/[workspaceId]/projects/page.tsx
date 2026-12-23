import type { Metadata } from 'next';
import { ProjectList } from '@/components/project/project-list';

export const metadata: Metadata = { title: 'Proyek · Orbit' };

export default function ProjectsPage() {
  return <ProjectList />;
}
