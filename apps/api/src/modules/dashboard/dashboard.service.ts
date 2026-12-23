import { Injectable } from '@nestjs/common';
import type { Dashboard } from '@orbit/contracts';
import { AccessService } from '../access/access.service.js';
import { DashboardRepository } from './dashboard.repository.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly accessService: AccessService,
    private readonly dashboardRepository: DashboardRepository,
  ) {}

  async get(userId: string, workspaceId: string): Promise<Dashboard> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    const projects = await this.dashboardRepository.listProgress(access);

    let openCount = 0;
    let overdueCount = 0;
    for (const project of projects) {
      openCount += project.issueCount - project.doneCount;
      overdueCount += project.overdueCount;
    }
    return { projects, openCount, overdueCount };
  }
}
