import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
  emailRequestSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@orbit/contracts';
import type {
  EmailRequestInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@orbit/contracts';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { SessionCookie } from '../sessions/session-cookie.js';
import { Public } from '../sessions/session.decorators.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { AuthThrottlerGuard } from './auth-throttler.guard.js';
import { AuthService } from './auth.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionsService: SessionsService,
    private readonly sessionCookie: SessionCookie,
  ) {}

  @Post('register')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard)
  register(@Body(new ZodValidationPipe(registerSchema)) input: RegisterInput): Promise<void> {
    return this.authService.register(input);
  }

  @Post('resend-verification')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard)
  resendVerification(
    @Body(new ZodValidationPipe(emailRequestSchema)) input: EmailRequestInput,
  ): Promise<void> {
    return this.authService.resendVerification(input.email);
  }

  @Post('verify-email')
  @HttpCode(204)
  verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) input: VerifyEmailInput,
  ): Promise<void> {
    return this.authService.verifyEmail(input.token);
  }

  @Post('login')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const session = await this.authService.login(input);
    this.sessionCookie.write(response, session.token, session.expiresAt);
  }

  /** Tetap berhasil walau sesi sudah tidak berlaku, agar cookie selalu terhapus. */
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.sessionCookie.read(request);
    if (token) {
      await this.sessionsService.revoke(token);
    }
    this.sessionCookie.clear(response);
  }

  @Post('forgot-password')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard)
  forgotPassword(
    @Body(new ZodValidationPipe(emailRequestSchema)) input: EmailRequestInput,
  ): Promise<void> {
    return this.authService.forgotPassword(input.email);
  }

  @Post('reset-password')
  @HttpCode(204)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) input: ResetPasswordInput,
  ): Promise<void> {
    return this.authService.resetPassword(input);
  }
}
