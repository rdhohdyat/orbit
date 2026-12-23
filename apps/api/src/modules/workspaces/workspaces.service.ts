import { Inject, Injectable } from '@nestjs/common';
import { canManageWorkspace } from '@orbit/contracts';
import type {
  CreateWorkspaceInput,
  Member,
  UpdateWorkspaceInput,
  Workspace,
} from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import { AccessService, assertAllowed } from '../access/access.service.js';
import { WorkspacesRepository } from './workspaces.repository.js';

@Injectable()
export class WorkspacesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accessService: AccessService,
    private readonly workspacesRepository: WorkspacesRepository,
  ) {}

  /** Workspace dan Owner tersimpan bersama, atau tidak sama sekali. */
  async create(userId: string, input: CreateWorkspaceInput): Promise<Workspace> {
    return this.db.transaction(async (tx) => {
      const workspace = await this.workspacesRepository.create(input.name, tx);
      await this.workspacesRepository.addMember(
        { workspaceId: workspace.id, userId, role: 'owner' },
        tx,
      );
      return { ...workspace, role: 'owner' };
    });
  }

  list(userId: string): Promise<Workspace[]> {
    return this.workspacesRepository.listForUser(userId);
  }

  async get(userId: string, workspaceId: string): Promise<Workspace> {
    const workspace = await this.workspacesRepository.findForUser(workspaceId, userId);
    if (!workspace) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Workspace tidak ditemukan.' });
    }
    return workspace;
  }

  async update(
    userId: string,
    workspaceId: string,
    input: UpdateWorkspaceInput,
  ): Promise<Workspace> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    assertAllowed(canManageWorkspace(access.role));

    await this.workspacesRepository.update(workspaceId, input);
    return this.get(userId, workspaceId);
  }

  async listMembers(userId: string, workspaceId: string): Promise<Member[]> {
    await this.accessService.requireWorkspace(userId, workspaceId);
    return this.workspacesRepository.listMembers(workspaceId);
  }
}
