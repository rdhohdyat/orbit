import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { createWorkspaceSchema, updateWorkspaceSchema } from '@orbit/contracts';
import type {
  CreateWorkspaceInput,
  Member,
  UpdateWorkspaceInput,
  Workspace,
} from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { WorkspacesService } from './workspaces.service.js';

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  create(
    @CurrentSession() { user }: AuthenticatedSession,
    @Body(new ZodValidationPipe(createWorkspaceSchema)) input: CreateWorkspaceInput,
  ): Promise<Workspace> {
    return this.workspacesService.create(user.id, input);
  }

  @Get()
  list(@CurrentSession() { user }: AuthenticatedSession): Promise<Workspace[]> {
    return this.workspacesService.list(user.id);
  }

  @Get(':workspaceId')
  get(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
  ): Promise<Workspace> {
    return this.workspacesService.get(user.id, workspaceId);
  }

  @Put(':workspaceId')
  update(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Body(new ZodValidationPipe(updateWorkspaceSchema)) input: UpdateWorkspaceInput,
  ): Promise<Workspace> {
    return this.workspacesService.update(user.id, workspaceId, input);
  }

  @Get(':workspaceId/members')
  listMembers(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
  ): Promise<Member[]> {
    return this.workspacesService.listMembers(user.id, workspaceId);
  }
}
