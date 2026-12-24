import { Controller, Get, UseGuards } from '@nestjs/common';
import type { IssueDevelopment } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { IssueDevelopmentService } from './issue-development.service.js';

@Controller('workspaces/:workspaceId/projects/:projectId/issues/:issueId/development')
@UseGuards(ProjectAccessGuard)
export class IssueDevelopmentController {
  constructor(private readonly developmentService: IssueDevelopmentService) {}

  @Get()
  get(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
  ): Promise<IssueDevelopment> {
    return this.developmentService.get(access, issueId);
  }
}
