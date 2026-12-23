import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { createInvitationSchema } from '@orbit/contracts';
import type { CreateInvitationInput, Invitation } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { InvitationsService } from './invitations.service.js';

/** Dipakai pengelola workspace. */
@Controller('workspaces/:workspaceId/invitations')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Get()
  list(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
  ): Promise<Invitation[]> {
    return this.invitationsService.list(user.id, workspaceId);
  }

  @Post()
  create(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Body(new ZodValidationPipe(createInvitationSchema)) input: CreateInvitationInput,
  ): Promise<Invitation> {
    return this.invitationsService.create(user, workspaceId, input);
  }

  @Post(':invitationId/resend')
  resend(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('invitationId') invitationId: string,
  ): Promise<Invitation> {
    return this.invitationsService.resend(user, workspaceId, invitationId);
  }

  @Delete(':invitationId')
  @HttpCode(204)
  cancel(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('invitationId') invitationId: string,
  ): Promise<void> {
    return this.invitationsService.cancel(user.id, workspaceId, invitationId);
  }
}
