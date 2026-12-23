import { Body, Controller, Delete, Get, HttpCode, Post, Put, UseGuards } from '@nestjs/common';
import { addSprintIssuesSchema, sprintInputSchema } from '@orbit/contracts';
import type { AddSprintIssuesInput, Sprint, SprintInput, SprintReport } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { SprintsService } from './sprints.service.js';

@Controller('workspaces/:workspaceId/projects/:projectId/sprints')
@UseGuards(ProjectAccessGuard)
export class SprintsController {
  constructor(private readonly sprintsService: SprintsService) {}

  @Get()
  list(@CurrentProject() access: ProjectAccess): Promise<Sprint[]> {
    return this.sprintsService.list(access);
  }

  @Post()
  create(
    @CurrentProject() access: ProjectAccess,
    @Body(new ZodValidationPipe(sprintInputSchema)) input: SprintInput,
  ): Promise<Sprint> {
    return this.sprintsService.create(access, input);
  }

  @Put(':sprintId')
  update(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
    @Body(new ZodValidationPipe(sprintInputSchema)) input: SprintInput,
  ): Promise<Sprint> {
    return this.sprintsService.update(access, sprintId, input);
  }

  @Post(':sprintId/issues')
  @HttpCode(200)
  addIssues(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
    @Body(new ZodValidationPipe(addSprintIssuesSchema)) input: AddSprintIssuesInput,
  ): Promise<Sprint> {
    return this.sprintsService.addIssues(access, sprintId, input.issueIds);
  }

  @Delete(':sprintId/issues/:issueId')
  @HttpCode(204)
  removeIssue(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
    @UuidParam('issueId') issueId: string,
  ): Promise<void> {
    return this.sprintsService.removeIssue(access, sprintId, issueId);
  }

  @Post(':sprintId/start')
  @HttpCode(200)
  start(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
  ): Promise<Sprint> {
    return this.sprintsService.start(access, sprintId);
  }

  @Post(':sprintId/close')
  @HttpCode(200)
  close(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
  ): Promise<Sprint> {
    return this.sprintsService.close(access, sprintId);
  }

  @Get(':sprintId/report')
  getReport(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('sprintId') sprintId: string,
  ): Promise<SprintReport> {
    return this.sprintsService.getReport(access, sprintId);
  }
}
