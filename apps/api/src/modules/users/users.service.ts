import { Inject, Injectable } from '@nestjs/common';
import type { ChangePasswordInput, CurrentUser, UpdateProfileInput } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database } from '../../database/database.module.js';
import type { AuthenticatedSession } from '../sessions/authenticated-session.js';
import { SessionsRepository } from '../sessions/sessions.repository.js';
import { hashPassword, verifyPassword } from './password-hasher.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly usersRepository: UsersRepository,
    private readonly sessionsRepository: SessionsRepository,
  ) {}

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<CurrentUser> {
    const user = await this.usersRepository.updateName(userId, input.name);
    if (!user) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
    }
    return { id: user.id, email: user.email, name: user.name };
  }

  /** Mengganti password dan mengeluarkan semua perangkat lain. */
  async changePassword(session: AuthenticatedSession, input: ChangePasswordInput): Promise<void> {
    const user = await this.usersRepository.findById(session.user.id);
    if (!user || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new AppError(400, {
        code: 'WRONG_CURRENT_PASSWORD',
        message: 'Password saat ini salah.',
      });
    }

    const passwordHash = await hashPassword(input.newPassword);
    await this.db.transaction(async (tx) => {
      await this.usersRepository.updatePassword(user.id, passwordHash, tx);
      await this.sessionsRepository.deleteOthers(user.id, session.sessionId, tx);
    });
  }
}
