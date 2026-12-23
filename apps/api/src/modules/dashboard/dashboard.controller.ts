import { Controller, Get } from '@nestjs/common';
import type { Dashboard } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { DashboardService } from './dashboard.service.js';

@Controller('workspaces/:workspaceId/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  get(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
  ): Promise<Dashboard> {
    return this.dashboardService.get(user.id, workspaceId);
  }
}
