import { Body, Controller, Delete, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { transferOwnershipSchema, updateMemberSchema } from '@orbit/contracts';
import type { Member, TransferOwnershipInput, UpdateMemberInput } from '@orbit/contracts';
import { UuidParam } from '../../common/uuid-param.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { MembersService } from './members.service.js';

@Controller('workspaces/:workspaceId')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('members')
  list(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
  ): Promise<Member[]> {
    return this.membersService.list(user.id, workspaceId);
  }

  @Patch('members/:memberId')
  @HttpCode(204)
  updateRole(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('memberId') memberId: string,
    @Body(new ZodValidationPipe(updateMemberSchema)) input: UpdateMemberInput,
  ): Promise<void> {
    return this.membersService.updateRole(user.id, workspaceId, memberId, input.role);
  }

  @Delete('members/:memberId')
  @HttpCode(204)
  remove(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @UuidParam('memberId') memberId: string,
  ): Promise<void> {
    return this.membersService.remove(user.id, workspaceId, memberId);
  }

  @Post('transfer-ownership')
  @HttpCode(204)
  transferOwnership(
    @CurrentSession() { user }: AuthenticatedSession,
    @UuidParam('workspaceId') workspaceId: string,
    @Body(new ZodValidationPipe(transferOwnershipSchema)) input: TransferOwnershipInput,
  ): Promise<void> {
    return this.membersService.transferOwnership(user.id, workspaceId, input.userId);
  }
}
