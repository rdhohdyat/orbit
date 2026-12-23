import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { IssueMovesService } from './issue-moves.service.js';
import { IssueSearchController } from './issue-search.controller.js';
import { IssuesController } from './issues.controller.js';
import { IssuesRepository } from './issues.repository.js';
import { IssuesService } from './issues.service.js';

@Module({
  imports: [AccessModule, ProjectsModule],
  controllers: [IssuesController, IssueSearchController],
  providers: [IssuesService, IssueMovesService, IssuesRepository],
})
export class IssuesModule {}
