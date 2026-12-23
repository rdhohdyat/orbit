import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { OriginGuard } from './common/origin.guard.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { GithubModule } from './modules/github/github.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { InvitationsModule } from './modules/invitations/invitations.module.js';
import { IssuesModule } from './modules/issues/issues.module.js';
import { MembersModule } from './modules/members/members.module.js';
import { ProjectsModule } from './modules/projects/projects.module.js';
import { SessionGuard } from './modules/sessions/session.guard.js';
import { SessionsModule } from './modules/sessions/sessions.module.js';
import { SprintsModule } from './modules/sprints/sprints.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WorkspacesModule } from './modules/workspaces/workspaces.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    HealthModule,
    SessionsModule,
    UsersModule,
    AuthModule,
    WorkspacesModule,
    MembersModule,
    InvitationsModule,
    ProjectsModule,
    IssuesModule,
    SprintsModule,
    DashboardModule,
    GithubModule,
  ],
  providers: [
    // Berlaku untuk semua rute dan dijalankan sesuai urutan ini.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class AppModule {}
