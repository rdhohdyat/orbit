import { Body, Controller, Delete, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import {
  createProjectSchema,
  listProjectsQuerySchema,
  updateProjectSchema,
} from '@orbit/contracts';
import type {
  CreateProjectInput,
  ListProjectsQuery,
  Member,
  Project,
  ProjectPage,
  UpdateProjectInput,
} from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { ProjectsService } from './projects.service.js';

@Controller('workspaces/:workspaceId/projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Body(new ZodValidationPipe(createProjectSchema)) input: CreateProjectInput,
  ): Promise<Project> {
    return this.projectsService.create(user.id, workspaceId, input);
  }

  @Get()
  list(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Query(new ZodValidationPipe(listProjectsQuerySchema)) query: ListProjectsQuery,
  ): Promise<ProjectPage> {
    return this.projectsService.list(user.id, workspaceId, query);
  }

  @Get(':projectId')
  get(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
  ): Promise<Project> {
    return this.projectsService.get(user.id, workspaceId, projectId);
  }

  @Put(':projectId')
  update(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
    @Body(new ZodValidationPipe(updateProjectSchema)) input: UpdateProjectInput,
  ): Promise<Project> {
    return this.projectsService.update(user.id, workspaceId, projectId, input);
  }

  @Post(':projectId/archive')
  @HttpCode(200)
  archive(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
  ): Promise<Project> {
    return this.projectsService.archive(user.id, workspaceId, projectId);
  }

  @Get(':projectId/members')
  listMembers(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
  ): Promise<Member[]> {
    return this.projectsService.listMembers(user.id, workspaceId, projectId);
  }

  @Put(':projectId/members/:memberId')
  @HttpCode(204)
  addMember(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
    @UuidParam('memberId') memberId: string,
  ): Promise<void> {
    return this.projectsService.addMember(user.id, workspaceId, projectId, memberId);
  }

  @Delete(':projectId/members/:memberId')
  @HttpCode(204)
  removeMember(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('projectId') projectId: string,
    @UuidParam('memberId') memberId: string,
  ): Promise<void> {
    return this.projectsService.removeMember(user.id, workspaceId, projectId, memberId);
  }
}
