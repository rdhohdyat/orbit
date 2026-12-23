import type { Metadata } from 'next';
import { ProjectSettings } from '@/components/project/project-settings';

export const metadata: Metadata = { title: 'Pengaturan proyek · Orbit' };

export default function Page() {
  return <ProjectSettings />;
}
