import { Controller, Get, Query } from '@nestjs/common';
import { myIssuesQuerySchema } from '@orbit/contracts';
import type { MyIssue, MyIssuesView } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { IssuesService } from './issues.service.js';

@Controller('workspaces/:workspaceId/my-issues')
export class MyIssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Get()
  list(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Query(new ZodValidationPipe(myIssuesQuerySchema)) { view }: { view: MyIssuesView },
  ): Promise<MyIssue[]> {
    return this.issuesService.listMine(user.id, workspaceId, view);
  }
}
