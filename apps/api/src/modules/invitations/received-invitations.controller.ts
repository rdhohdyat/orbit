import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { invitationTokenSchema } from '@orbit/contracts';
import type { InvitationTokenInput, ReceivedInvitation, Workspace } from '@orbit/contracts';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession, Public } from '../sessions/session.decorators.js';
import { InvitationsService } from './invitations.service.js';

/**
 * Dipakai penerima undangan. Token selalu dikirim di body, karena alamat
 * permintaan biasanya ikut tercatat di log server.
 */
@Controller('invitations')
export class ReceivedInvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  /** Bisa dibuka sebelum masuk, agar penerima tahu undangan ini dari siapa. */
  @Public()
  @Post('view')
  @HttpCode(200)
  view(
    @Body(new ZodValidationPipe(invitationTokenSchema)) input: InvitationTokenInput,
  ): Promise<ReceivedInvitation> {
    return this.invitationsService.view(input.token);
  }

  @Post('accept')
  @HttpCode(200)
  accept(
    @CurrentSession() { user }: AuthenticatedSession,
    @Body(new ZodValidationPipe(invitationTokenSchema)) input: InvitationTokenInput,
  ): Promise<Workspace> {
    return this.invitationsService.accept(user, input.token);
  }

  @Post('decline')
  @HttpCode(204)
  decline(
    @CurrentSession() { user }: AuthenticatedSession,
    @Body(new ZodValidationPipe(invitationTokenSchema)) input: InvitationTokenInput,
  ): Promise<void> {
    return this.invitationsService.decline(user, input.token);
  }
}
