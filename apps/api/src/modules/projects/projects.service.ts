import { Inject, Injectable } from '@nestjs/common';
import { canManageProjects, canSeeAllProjects } from '@orbit/contracts';
import type {
  CreateProjectInput,
  ListProjectsQuery,
  Member,
  Project,
  ProjectPage,
  UpdateProjectInput,
} from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import {
  AccessService,
  assertAllowed,
  assertNotArchived,
  projectArchivedError,
} from '../access/access.service.js';
import { ProjectsRepository } from './projects.repository.js';

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accessService: AccessService,
    private readonly projectsRepository: ProjectsRepository,
  ) {}

  async create(userId: string, workspaceId: string, input: CreateProjectInput): Promise<Project> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    assertAllowed(canManageProjects(access.role));

    const project = await this.projectsRepository.create(workspaceId, input);
    if (!project) {
      throw new AppError(409, {
        code: 'PROJECT_KEY_TAKEN',
        message: `Kunci ${input.key} sudah dipakai proyek lain di workspace ini.`,
      });
    }
    return project;
  }

  async list(userId: string, workspaceId: string, query: ListProjectsQuery): Promise<ProjectPage> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    return this.projectsRepository.list(
      workspaceId,
      query,
      canSeeAllProjects(access.role) ? undefined : userId,
    );
  }

  async get(userId: string, workspaceId: string, projectId: string): Promise<Project> {
    await this.accessService.requireProject(userId, workspaceId, projectId);
    const project = await this.projectsRepository.find(workspaceId, projectId);
    if (!project) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Proyek tidak ditemukan.' });
    }
    return project;
  }

  async update(
    userId: string,
    workspaceId: string,
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<Project> {
    await this.requireManageable(userId, workspaceId, projectId);
    return this.saveChanges(workspaceId, projectId, input);
  }

  async archive(userId: string, workspaceId: string, projectId: string): Promise<Project> {
    await this.requireManageable(userId, workspaceId, projectId);
    return this.saveChanges(workspaceId, projectId, { status: 'archived' });
  }

  async listMembers(userId: string, workspaceId: string, projectId: string): Promise<Member[]> {
    await this.accessService.requireProject(userId, workspaceId, projectId);
    return this.projectsRepository.listMembers(workspaceId, projectId);
  }

  async addMember(
    userId: string,
    workspaceId: string,
    projectId: string,
    memberId: string,
  ): Promise<void> {
    await this.requireManageable(userId, workspaceId, projectId);
    if (!(await this.accessService.findRole(memberId, workspaceId))) {
      throw new AppError(400, {
        code: 'NOT_WORKSPACE_MEMBER',
        message: 'Orang ini bukan anggota workspace.',
      });
    }
    await this.projectsRepository.addMember(workspaceId, projectId, memberId);
  }

  async removeMember(
    userId: string,
    workspaceId: string,
    projectId: string,
    memberId: string,
  ): Promise<void> {
    await this.requireManageable(userId, workspaceId, projectId);

    await this.db.transaction(async (tx) => {
      await this.projectsRepository.lockActive(projectId, tx);
      // Dibaca setelah proyek terkunci, agar tidak berubah di tengah proses.
      const role = await this.accessService.findRole(memberId, workspaceId, tx);
      await this.projectsRepository.removeMember(workspaceId, projectId, memberId, tx);
      // Owner dan Admin tetap punya akses, jadi issue mereka tidak dikosongkan.
      if (!role || !canSeeAllProjects(role)) {
        await this.projectsRepository.unassignIssues(projectId, memberId, tx);
      }
    });
  }

  private async requireManageable(
    userId: string,
    workspaceId: string,
    projectId: string,
  ): Promise<void> {
    const access = await this.accessService.requireProject(userId, workspaceId, projectId);
    assertAllowed(canManageProjects(access.role));
    assertNotArchived(access.projectStatus);
  }

  private async saveChanges(
    workspaceId: string,
    projectId: string,
    changes: UpdateProjectInput | { status: 'archived' },
  ): Promise<Project> {
    const project = await this.projectsRepository.updateActive(workspaceId, projectId, changes);
    if (!project) {
      // Proyek diarsipkan orang lain tepat setelah pemeriksaan di atas.
      throw projectArchivedError();
    }
    return project;
  }
}
