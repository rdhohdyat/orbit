import type { Project, Workspace, WorkspaceRole } from '@orbit/contracts';
import { eq } from 'drizzle-orm';
import type { Database } from '../src/database/database.module.js';
import { users, workspaceMembers } from '../src/database/schema/index.js';
import type { TestClient } from './test-client.js';

export async function createWorkspace(client: TestClient, name = 'Studio'): Promise<Workspace> {
  const response = await client.post('/api/workspaces').send({ name }).expect(201);
  return response.body as Workspace;
}

export async function createProject(
  client: TestClient,
  workspaceId: string,
  key: string,
  name = `Proyek ${key}`,
): Promise<Project> {
  const response = await client
    .post(`/api/workspaces/${workspaceId}/projects`)
    .send({ key, name })
    .expect(201);
  return response.body as Project;
}

/** Undangan baru ada di Sprint 2, jadi tes menambah anggota lewat database. */
export async function joinWorkspace(
  db: Database,
  workspaceId: string,
  email: string,
  role: WorkspaceRole,
): Promise<string> {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!user) {
    throw new Error('Pengguna tidak ditemukan');
  }
  await db.insert(workspaceMembers).values({ workspaceId, userId: user.id, role });
  return user.id;
}
