import { Controller, Get, UseGuards } from '@nestjs/common';
import type { IssueDevelopment, IssueTransition } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { IssueDevelopmentService } from './issue-development.service.js';

@Controller('workspaces/:workspaceId/projects/:projectId/issues/:issueId')
@UseGuards(ProjectAccessGuard)
export class IssueDevelopmentController {
  constructor(private readonly developmentService: IssueDevelopmentService) {}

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
}
