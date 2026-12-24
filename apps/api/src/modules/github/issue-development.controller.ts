import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { submitQaSchema } from '@orbit/contracts';
import type { Issue, IssueDevelopment, IssueTransition, SubmitQaInput } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { IssueDevelopmentService } from './issue-development.service.js';
import { IssueQaService } from './issue-qa.service.js';

@Controller('workspaces/:workspaceId/projects/:projectId/issues/:issueId')
@UseGuards(ProjectAccessGuard)
export class IssueDevelopmentController {
  constructor(
    private readonly developmentService: IssueDevelopmentService,
    private readonly qaService: IssueQaService,
  ) {}

  @Get('development')
  get(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
  ): Promise<IssueDevelopment> {
    return this.developmentService.get(access, issueId);
  }

  @Get('transitions')
  listTransitions(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
  ): Promise<IssueTransition[]> {
    return this.developmentService.listTransitions(access, issueId);
  }

  @Post('qa')
  @HttpCode(200)
  submitQa(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
    @Body(new ZodValidationPipe(submitQaSchema)) input: SubmitQaInput,
  ): Promise<Issue> {
    return this.qaService.submit(access, issueId, input);
  }
}
