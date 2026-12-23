import { Injectable } from '@nestjs/common';
import { canSeeAllProjects } from '@orbit/contracts';
import type { ProjectStatus, WorkspaceRole } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { AccessRepository } from './access.repository.js';

export interface WorkspaceAccess {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
}

export interface ProjectAccess extends WorkspaceAccess {
  projectId: string;
  projectStatus: ProjectStatus;
}

/**
 * Pintu masuk untuk semua data workspace. Service lain memanggilnya di awal
 * setiap tindakan, jadi peran selalu dibaca dari database dan pencabutan akses
 * langsung berlaku.
 */
@Injectable()
export class AccessService {
  constructor(private readonly accessRepository: AccessRepository) {}

  /** Bukan anggota mendapat 404 agar keberadaan workspace tidak bocor. */
  async requireWorkspace(userId: string, workspaceId: string): Promise<WorkspaceAccess> {
    const role = await this.accessRepository.findRole(workspaceId, userId);
    if (!role) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Workspace tidak ditemukan.' });
    }
    return { userId, workspaceId, role };
  }

  async isWorkspaceMember(userId: string, workspaceId: string): Promise<boolean> {
    return (await this.accessRepository.findRole(workspaceId, userId)) !== undefined;
  }

  async requireProject(
    userId: string,
    workspaceId: string,
    projectId: string,
  ): Promise<ProjectAccess> {
    const access = await this.requireWorkspace(userId, workspaceId);
    const project = await this.accessRepository.findProject(workspaceId, projectId, userId);
    if (!project || (!project.isMember && !canSeeAllProjects(access.role))) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Proyek tidak ditemukan.' });
    }
    return { ...access, projectId, projectStatus: project.status };
  }
}

/** Menolak tindakan jika peran pengguna tidak cukup. */
export function assertAllowed(isAllowed: boolean): void {
  if (!isAllowed) {
    throw new AppError(403, {
      code: 'FORBIDDEN',
      message: 'Peran Anda tidak mengizinkan tindakan ini.',
    });
  }
}

/** Proyek arsip hanya bisa dibaca. */
export function assertNotArchived(status: ProjectStatus): void {
  if (status === 'archived') {
    throw projectArchivedError();
  }
}

export function projectArchivedError(): AppError {
  return new AppError(409, {
    code: 'PROJECT_ARCHIVED',
    message: 'Proyek ini sudah diarsipkan dan hanya bisa dibaca.',
  });
}
