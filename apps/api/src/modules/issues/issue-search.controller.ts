import { Controller, Get, Query } from '@nestjs/common';
import { searchIssuesQuerySchema } from '@orbit/contracts';
import type { IssueSearchResult, SearchIssuesQuery } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { IssuesService } from './issues.service.js';

@Controller('workspaces/:workspaceId/issue-search')
export class IssueSearchController {
  constructor(private readonly issuesService: IssuesService) {}

  @Get()
  search(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Query(new ZodValidationPipe(searchIssuesQuerySchema)) { search }: SearchIssuesQuery,
  ): Promise<IssueSearchResult[]> {
    return this.issuesService.search(user.id, workspaceId, search);
  }
}
