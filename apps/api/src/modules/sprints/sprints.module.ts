import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { IssuesModule } from '../issues/issues.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { QaModule } from '../qa/qa.module.js';
import { SprintIssueMover } from './sprint-issue-mover.js';
import { SprintsController } from './sprints.controller.js';
import { SprintsRepository } from './sprints.repository.js';
import { SprintsService } from './sprints.service.js';

@Module({
  imports: [AccessModule, IssuesModule, ProjectsModule, QaModule],
  controllers: [SprintsController],
  providers: [SprintsService, SprintIssueMover, SprintsRepository],
})
export class SprintsModule {}
