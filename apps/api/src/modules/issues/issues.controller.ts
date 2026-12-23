import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  createIssueSchema,
  listIssuesQuerySchema,
  moveIssueSchema,
  updateIssueSchema,
} from '@orbit/contracts';
import type {
  CreateIssueInput,
  Issue,
  IssueSummary,
  IssueTransition,
  ListIssuesQuery,
  MoveIssueInput,
  Person,
  UpdateIssueInput,
} from '@orbit/contracts';
import { z } from 'zod';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { ProjectAccess } from '../access/access.service.js';
import { CurrentProject, ProjectAccessGuard } from '../access/project-access.guard.js';
import { IssueMovesService } from './issue-moves.service.js';
import { IssuesService } from './issues.service.js';

const issueNumberSchema = z.coerce.number().int().min(1).max(2_147_483_647);

@Controller('workspaces/:workspaceId/projects/:projectId')
@UseGuards(ProjectAccessGuard)
export class IssuesController {
  constructor(
    private readonly issuesService: IssuesService,
    private readonly issueMovesService: IssueMovesService,
  ) {}

  @Post('issues')
  create(
    @CurrentProject() access: ProjectAccess,
    @Body(new ZodValidationPipe(createIssueSchema)) input: CreateIssueInput,
  ): Promise<Issue> {
    return this.issuesService.create(access, input);
  }

  @Get('issues')
  list(
    @CurrentProject() access: ProjectAccess,
    @Query(new ZodValidationPipe(listIssuesQuerySchema)) query: ListIssuesQuery,
  ): Promise<IssueSummary[]> {
    return this.issuesService.list(access, query);
  }

  /** Memakai nomor karena tautan issue berisi kode seperti TOK-42. */
  @Get('issues/by-number/:number')
  getByNumber(
    @CurrentProject() access: ProjectAccess,
    @Param('number', new ZodValidationPipe(issueNumberSchema)) number: number,
  ): Promise<Issue> {
    return this.issuesService.getByNumber(access, number);
  }

  @Put('issues/:issueId')
  update(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
    @Body(new ZodValidationPipe(updateIssueSchema)) input: UpdateIssueInput,
  ): Promise<Issue> {
    return this.issuesService.update(access, issueId, input);
  }

  @Delete('issues/:issueId')
  @HttpCode(204)
  remove(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
  ): Promise<void> {
    return this.issuesService.remove(access, issueId);
  }

  @Post('issues/:issueId/move')
  @HttpCode(200)
  move(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
    @Body(new ZodValidationPipe(moveIssueSchema)) input: MoveIssueInput,
  ): Promise<Issue> {
    return this.issueMovesService.move(access, issueId, input);
  }

  @Get('issues/:issueId/transitions')
  listTransitions(
    @CurrentProject() access: ProjectAccess,
    @UuidParam('issueId') issueId: string,
  ): Promise<IssueTransition[]> {
    return this.issuesService.listTransitions(access, issueId);
  }

  @Get('assignees')
  listAssignees(@CurrentProject() access: ProjectAccess): Promise<Person[]> {
    return this.issuesService.listAssignees(access);
  }

  @Get('labels')
  listLabels(@CurrentProject() access: ProjectAccess): Promise<string[]> {
    return this.issuesService.listLabels(access);
  }
}
