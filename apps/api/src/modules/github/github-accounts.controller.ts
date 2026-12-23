import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Post,
  Query,
  Redirect,
} from '@nestjs/common';
import { authorizeGithubSchema } from '@orbit/contracts';
import type { AuthorizeGithubInput, GithubAccount, GithubAuthorization } from '@orbit/contracts';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { CurrentSession } from '../sessions/session.decorators.js';
import { GithubAccountsService } from './github-accounts.service.js';
import { githubCallbackSchema } from './github-callback.js';
import type { GithubCallback } from './github-callback.js';

@Controller('github')
export class GithubAccountsController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly accountsService: GithubAccountsService,
  ) {}

  @Get('account')
  getAccount(@CurrentSession() { user }: AuthenticatedSession): Promise<GithubAccount> {
    return this.accountsService.getAccount(user.id);
  }

  @Delete('account')
  @HttpCode(204)
  unlink(@CurrentSession() { user }: AuthenticatedSession): Promise<void> {
    return this.accountsService.unlink(user.id);
  }

  @Post('authorize')
  @HttpCode(200)
  authorize(
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(authorizeGithubSchema)) { returnTo }: AuthorizeGithubInput,
  ): Promise<GithubAuthorization> {
    return this.accountsService.authorize(session, returnTo);
  }

  /** Dibuka oleh browser setelah pengguna memberi izin di GitHub. */
  @Get('callback')
  @Redirect()
  async finish(
    @CurrentSession() session: AuthenticatedSession,
    @Query(new ZodValidationPipe(githubCallbackSchema)) callback: GithubCallback,
  ): Promise<{ url: string }> {
    return { url: `${this.env.WEB_ORIGIN}${await this.accountsService.finish(session, callback)}` };
  }
}
