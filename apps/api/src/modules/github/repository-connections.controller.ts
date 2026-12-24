import { Body, Controller, Delete, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { connectRepositorySchema } from '@orbit/contracts';
import type { AvailableRepository, ConnectRepositoryInput, ProjectGithub } from '@orbit/contracts';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { RepositoryConnectionsService } from './repository-connections.service.js';

@Controller('workspaces/:workspaceId/projects/:projectId/github')
@UseGuards(ProjectAccessGuard)
export class RepositoryConnectionsController {
  constructor(private readonly connectionsService: RepositoryConnectionsService) {}

  @Get()
  get(@CurrentProject() access: ProjectAccess): Promise<ProjectGithub> {
    return this.connectionsService.get(access);
  }

  @Get('repositories')
  listAvailable(@CurrentProject() access: ProjectAccess): Promise<AvailableRepository[]> {
    return this.connectionsService.listAvailable(access);
  }

  @Post('connection')
  connect(
    @CurrentProject() access: ProjectAccess,
    @Body(new ZodValidationPipe(connectRepositorySchema)) input: ConnectRepositoryInput,
  ): Promise<ProjectGithub> {
    return this.connectionsService.connect(access, input);
  }

  @Post('sync')
  @HttpCode(200)
  sync(@CurrentProject() access: ProjectAccess): Promise<ProjectGithub> {
    return this.connectionsService.sync(access);
  }

  @Delete('connection')
  @HttpCode(204)
  disconnect(@CurrentProject() access: ProjectAccess): Promise<void> {
    return this.connectionsService.disconnect(access);
  }
}
