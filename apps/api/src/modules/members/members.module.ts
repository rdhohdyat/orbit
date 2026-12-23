import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { InvitationsModule } from '../invitations/invitations.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { MembersController } from './members.controller.js';
import { MembersRepository } from './members.repository.js';
import { MembersService } from './members.service.js';

@Module({
  imports: [AccessModule, InvitationsModule, WorkspacesModule],
  controllers: [MembersController],
  providers: [MembersService, MembersRepository],
})
export class MembersModule {}
