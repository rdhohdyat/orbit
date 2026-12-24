import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { QaModule } from '../qa/qa.module.js';
import { IssueMovesService } from './issue-moves.service.js';
import { IssueSearchController } from './issue-search.controller.js';
import { IssuesController } from './issues.controller.js';
import { IssuesRepository } from './issues.repository.js';
import { IssuesService } from './issues.service.js';
import { MyIssuesController } from './my-issues.controller.js';
import { SprintIssuesRepository } from './sprint-issues.repository.js';

@Module({
  imports: [AccessModule, ProjectsModule, QaModule],
  controllers: [IssuesController, IssueSearchController, MyIssuesController],
  providers: [IssuesService, IssueMovesService, IssuesRepository, SprintIssuesRepository],
  exports: [IssueMovesService, IssuesService, IssuesRepository, SprintIssuesRepository],
})
export class IssuesModule {}
