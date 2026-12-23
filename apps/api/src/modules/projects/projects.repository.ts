import { Inject, Injectable } from '@nestjs/common';
import { PROJECT_PAGE_SIZE } from '@orbit/contracts';
import type {
  CreateProjectInput,
  ListProjectsQuery,
  Member,
  Project,
  ProjectPage,
  UpdateProjectInput,
} from '@orbit/contracts';
import { and, asc, count, eq, ilike, inArray, ne, or } from 'drizzle-orm';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { projectMembers, projects, users, workspaceMembers } from '../../database/schema/index.js';

const projectColumns = {
  id: projects.id,
  key: projects.key,
  name: projects.name,
  description: projects.description,
  status: projects.status,
  startDate: projects.startDate,
  dueDate: projects.dueDate,
};

@Injectable()
export class ProjectsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Mengembalikan undefined jika kunci sudah dipakai di workspace yang sama. */
  async create(workspaceId: string, input: CreateProjectInput): Promise<Project | undefined> {
    const [project] = await this.db
      .insert(projects)
      .values({ workspaceId, ...input })
      .onConflictDoNothing({ target: [projects.workspaceId, projects.key] })
      .returning(projectColumns);
    return project;
  }

  /** `onlyForMember` membatasi daftar ke proyek yang diikuti pengguna itu. */
  async list(
    workspaceId: string,
    query: ListProjectsQuery,
    onlyForMember?: string,
  ): Promise<ProjectPage> {
    const pattern = `%${escapeLikePattern(query.search)}%`;
    const where = and(
      eq(projects.workspaceId, workspaceId),
      query.status ? eq(projects.status, query.status) : ne(projects.status, 'archived'),
      query.search ? or(ilike(projects.name, pattern), ilike(projects.key, pattern)) : undefined,
      onlyForMember ? inArray(projects.id, this.projectIdsOf(onlyForMember)) : undefined,
    );

    const [items, [result]] = await Promise.all([
      this.db
        .select(projectColumns)
        .from(projects)
        .where(where)
        // ID menjaga urutan tetap sama saat ada nama yang kembar.
        .orderBy(asc(projects.name), asc(projects.id))
        .limit(PROJECT_PAGE_SIZE)
        .offset((query.page - 1) * PROJECT_PAGE_SIZE),
      this.db.select({ total: count() }).from(projects).where(where),
    ]);
    return { items, total: result?.total ?? 0 };
  }

  private projectIdsOf(userId: string) {
    return this.db
      .select({ id: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.userId, userId));
  }

  async find(workspaceId: string, projectId: string): Promise<Project | undefined> {
    const [project] = await this.db
      .select(projectColumns)
      .from(projects)
      .where(inWorkspace(workspaceId, projectId));
    return project;
  }

  /** Mengembalikan undefined jika proyek sudah diarsipkan. */
  async updateActive(
    workspaceId: string,
    projectId: string,
    changes: UpdateProjectInput | { status: 'archived' },
  ): Promise<Project | undefined> {
    const [project] = await this.db
      .update(projects)
      .set(changes)
      .where(and(inWorkspace(workspaceId, projectId), ne(projects.status, 'archived')))
      .returning(projectColumns);
    return project;
  }

  async listMembers(workspaceId: string, projectId: string): Promise<Member[]> {
    return this.db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: workspaceMembers.role,
      })
      .from(projectMembers)
      .innerJoin(
        workspaceMembers,
        and(
          eq(workspaceMembers.workspaceId, projectMembers.workspaceId),
          eq(workspaceMembers.userId, projectMembers.userId),
        ),
      )
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(
        and(eq(projectMembers.workspaceId, workspaceId), eq(projectMembers.projectId, projectId)),
      )
      .orderBy(asc(users.name), asc(users.id));
  }

  /** Aman dipanggil dua kali untuk orang yang sama. */
  async addMember(workspaceId: string, projectId: string, userId: string): Promise<void> {
    await this.db
      .insert(projectMembers)
      .values({ workspaceId, projectId, userId })
      .onConflictDoNothing({ target: [projectMembers.projectId, projectMembers.userId] });
  }

  async removeMember(workspaceId: string, projectId: string, userId: string): Promise<void> {
    await this.db
      .delete(projectMembers)
      .where(
        and(
          eq(projectMembers.workspaceId, workspaceId),
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, userId),
        ),
      );
  }
}

function inWorkspace(workspaceId: string, projectId: string) {
  return and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId));
}

/** Agar % dan _ yang ditulis pengguna dicari sebagai teks biasa. */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
