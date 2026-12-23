import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { MailModule } from '../mail/mail.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsRepository } from './invitations.repository.js';
import { InvitationsService } from './invitations.service.js';
import { ReceivedInvitationsController } from './received-invitations.controller.js';

@Module({
  imports: [AccessModule, MailModule, WorkspacesModule],
  controllers: [InvitationsController, ReceivedInvitationsController],
  providers: [InvitationsService, InvitationsRepository],
  exports: [InvitationsRepository],
})
export class InvitationsModule {}
