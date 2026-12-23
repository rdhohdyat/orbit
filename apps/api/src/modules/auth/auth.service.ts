import { Inject, Injectable } from '@nestjs/common';
import type { LoginInput, RegisterInput, ResetPasswordInput } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { createSecretToken, hashSecretToken } from '../../common/secret-token.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { MailService } from '../mail/mail.service.js';
import { SessionsRepository } from '../sessions/sessions.repository.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { hashPassword, verifyPassword } from '../users/password-hasher.js';
import { UsersRepository } from '../users/users.repository.js';
import { alreadyRegisteredEmail, resetPasswordEmail, verificationEmail } from './account-emails.js';
import { AccountTokensRepository } from './account-tokens.repository.js';
import type { AccountTokenType } from './account-tokens.repository.js';

const HOUR_MS = 60 * 60 * 1000;
const TOKEN_LIFETIME_MS: Record<AccountTokenType, number> = {
  verify_email: 24 * HOUR_MS,
  reset_password: HOUR_MS,
};

@Injectable()
export class AuthService {
  // Dipakai saat email tidak ditemukan, agar lamanya login tidak membocorkan
  // apakah sebuah email terdaftar.
  private readonly unknownUserHash = hashPassword(createSecretToken().value);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly usersRepository: UsersRepository,
    private readonly tokensRepository: AccountTokensRepository,
    private readonly sessionsRepository: SessionsRepository,
    private readonly sessionsService: SessionsService,
    private readonly mailService: MailService,
  ) {}

  /** Selalu berhasil bagi pemanggil, meskipun email sudah terdaftar. */
  async register(input: RegisterInput): Promise<void> {
    const passwordHash = await hashPassword(input.password);

    const token = await this.db.transaction(async (tx) => {
      const user = await this.usersRepository.createOrReplaceUnverified(
        { email: input.email, name: input.name, passwordHash },
        tx,
      );
      return user ? this.issueToken(user.id, 'verify_email', tx) : undefined;
    });

    this.mailService.sendInBackground(
      token
        ? verificationEmail(input.email, this.env.WEB_ORIGIN, token)
        : alreadyRegisteredEmail(input.email, this.env.WEB_ORIGIN),
    );
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.usersRepository.findByEmail(email);
    if (!user || user.emailVerifiedAt) {
      return;
    }
    const token = await this.db.transaction((tx) => this.issueToken(user.id, 'verify_email', tx));
    this.mailService.sendInBackground(verificationEmail(email, this.env.WEB_ORIGIN, token));
  }

  async verifyEmail(token: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const userId = await this.consumeToken(token, 'verify_email', tx);
      await this.usersRepository.markEmailVerified(userId, tx);
    });
  }

  async login(input: LoginInput): Promise<{ token: string; expiresAt: Date }> {
    const user = await this.usersRepository.findByEmail(input.email);
    const passwordHash = user?.passwordHash ?? (await this.unknownUserHash);
    const isPasswordCorrect = await verifyPassword(passwordHash, input.password);

    if (!user || !isPasswordCorrect) {
      throw new AppError(401, {
        code: 'INVALID_CREDENTIALS',
        message: 'Email atau password salah.',
      });
    }
    // Baru diberitahukan setelah password benar, jadi orang lain tidak bisa
    // memakai pesan ini untuk mencari email yang terdaftar.
    if (!user.emailVerifiedAt) {
      throw new AppError(403, {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Verifikasi email Anda sebelum masuk.',
      });
    }
    return this.sessionsService.create(user.id);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.usersRepository.findByEmail(email);
    if (!user) {
      return;
    }
    const token = await this.db.transaction((tx) => this.issueToken(user.id, 'reset_password', tx));
    this.mailService.sendInBackground(resetPasswordEmail(email, this.env.WEB_ORIGIN, token));
  }

  /** Mengganti password dan mengeluarkan semua perangkat. */
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const passwordHash = await hashPassword(input.password);

    await this.db.transaction(async (tx) => {
      const userId = await this.consumeToken(input.token, 'reset_password', tx);
      await this.usersRepository.updatePassword(userId, passwordHash, tx);
      // Tautan reset hanya bisa dibuka pemilik email, jadi email ikut terbukti.
      await this.usersRepository.markEmailVerified(userId, tx);
      await this.sessionsRepository.deleteAll(userId, tx);
    });
  }

  /** Membuat token baru dan mematikan token lama yang sejenis. */
  private async issueToken(
    userId: string,
    type: AccountTokenType,
    executor: DatabaseExecutor,
  ): Promise<string> {
    const token = createSecretToken();
    const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS[type]);
    await this.tokensRepository.deleteUnused(userId, type, executor);
    await this.tokensRepository.create(
      { userId, type, tokenHash: token.hash, expiresAt },
      executor,
    );
    return token.value;
  }

  private async consumeToken(
    token: string,
    type: AccountTokenType,
    executor: DatabaseExecutor,
  ): Promise<string> {
    const userId = await this.tokensRepository.consume(
      hashSecretToken(token),
      type,
      new Date(),
      executor,
    );
    if (!userId) {
      throw new AppError(400, {
        code: 'TOKEN_INVALID',
        message: 'Tautan tidak berlaku atau sudah dipakai. Minta tautan baru.',
      });
    }
    return userId;
  }
}
