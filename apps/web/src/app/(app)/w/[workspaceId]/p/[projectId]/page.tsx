import { redirect } from 'next/navigation';

interface ProjectPageProps {
  params: Promise<{ workspaceId: string; projectId: string }>;
}

/** Halaman awal proyek adalah papannya. */
export default async function ProjectPage({ params }: ProjectPageProps) {
  const { workspaceId, projectId } = await params;
  redirect(`/w/${workspaceId}/p/${projectId}/board`);
}
