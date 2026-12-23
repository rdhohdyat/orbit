import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { changePasswordSchema, updateProfileSchema } from '@orbit/contracts';
import type { ChangePasswordInput, CurrentUser, UpdateProfileInput } from '@orbit/contracts';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { UsersService } from './users.service.js';

@Controller('me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getCurrentUser(@CurrentSession() session: AuthenticatedSession): CurrentUser {
    return session.user;
  }

  @Patch()
  updateProfile(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(updateProfileSchema)) input: UpdateProfileInput,
  ): Promise<CurrentUser> {
    return this.usersService.updateProfile(session.user.id, input);
  }

  @Post('password')
  @HttpCode(204)
  changePassword(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(changePasswordSchema)) input: ChangePasswordInput,
  ): Promise<void> {
    return this.usersService.changePassword(session, input);
  }
}
