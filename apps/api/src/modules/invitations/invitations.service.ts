import { Inject, Injectable } from '@nestjs/common';
import { canManageMembers } from '@orbit/contracts';
import type {
  CreateInvitationInput,
  CurrentUser,
  Invitation,
  ReceivedInvitation,
  Workspace,
} from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { createSecretToken, hashSecretToken } from '../../common/secret-token.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { AccessService, assertAllowed } from '../access/access.service.js';
import { MailService } from '../mail/mail.service.js';
import { WorkspacesRepository } from '../workspaces/workspaces.repository.js';
import { invitationEmail } from './invitation-email.js';
import { InvitationsRepository } from './invitations.repository.js';
import type { InvitationRow } from './invitations.repository.js';

const HOUR_MS = 60 * 60 * 1000;
const INVITATION_LIFETIME_MS = 7 * 24 * HOUR_MS;
const MAX_INVITATIONS_PER_HOUR = 20;

@Injectable()
export class InvitationsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly accessService: AccessService,
    private readonly invitationsRepository: InvitationsRepository,
    private readonly workspacesRepository: WorkspacesRepository,
    private readonly mailService: MailService,
  ) {}

  async list(userId: string, workspaceId: string): Promise<Invitation[]> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    assertAllowed(canManageMembers(access.role));
    const rows = await this.invitationsRepository.listPending(workspaceId);
    return rows.map(toInvitation);
  }

  async create(
    user: CurrentUser,
    workspaceId: string,
    input: CreateInvitationInput,
  ): Promise<Invitation> {
    const { invitation, token } = await this.db.transaction(async (tx) => {
      await this.lockForManager(user.id, workspaceId, tx);
      return this.issue(user.id, workspaceId, input, tx);
    });
    return this.send(user, workspaceId, invitation, token);
  }

  /** Mengirim token baru. Undangan lama dibatalkan, jadi tautan lamanya mati. */
  async resend(user: CurrentUser, workspaceId: string, invitationId: string): Promise<Invitation> {
    const { invitation, token } = await this.db.transaction(async (tx) => {
      await this.lockForManager(user.id, workspaceId, tx);
      const old = await this.invitationsRepository.findPending(workspaceId, invitationId, tx);
      if (!old) {
        throw invitationNotFoundError();
      }
      return this.issue(user.id, workspaceId, { email: old.email, role: old.role }, tx);
    });
    return this.send(user, workspaceId, invitation, token);
  }

  async cancel(userId: string, workspaceId: string, invitationId: string): Promise<void> {
    const access = await this.accessService.requireWorkspace(userId, workspaceId);
    assertAllowed(canManageMembers(access.role));
    if (!(await this.invitationsRepository.cancel(workspaceId, invitationId))) {
      throw invitationNotFoundError();
    }
  }

  async view(token: string): Promise<ReceivedInvitation> {
    const invitation = await this.invitationsRepository.findByToken(
      hashSecretToken(token),
      new Date(),
    );
    if (!invitation) {
      throw invitationInvalidError();
    }
    return invitation;
  }

  /** Undangan terpakai dan keanggotaan tersimpan bersama, atau tidak sama sekali. */
  async accept(user: CurrentUser, token: string): Promise<Workspace> {
    const workspaceId = await this.db.transaction(async (tx) => {
      const invitation = await this.answer(user, token, 'accepted', tx);
      await this.workspacesRepository.addMember({ ...invitation, userId: user.id }, tx);
      return invitation.workspaceId;
    });

    const workspace = await this.workspacesRepository.findForUser(workspaceId, user.id);
    if (!workspace) {
      throw new Error('Keanggotaan baru tidak ditemukan');
    }
    return workspace;
  }

  async decline(user: CurrentUser, token: string): Promise<void> {
    await this.answer(user, token, 'declined', this.db);
  }

  /** Peran dibaca setelah workspace terkunci, agar tidak berubah di tengah proses. */
  private async lockForManager(
    userId: string,
    workspaceId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await this.workspacesRepository.lock(workspaceId, executor);
    const access = await this.accessService.requireWorkspace(userId, workspaceId, executor);
    assertAllowed(canManageMembers(access.role));
  }

  private async issue(
    invitedBy: string,
    workspaceId: string,
    { email, role }: CreateInvitationInput,
    executor: DatabaseExecutor,
  ): Promise<{ invitation: InvitationRow; token: string }> {
    const now = Date.now();
    if (await this.invitationsRepository.isWorkspaceMember(workspaceId, email, executor)) {
      throw new AppError(409, {
        code: 'ALREADY_MEMBER',
        message: 'Orang ini sudah menjadi anggota workspace.',
      });
    }
    // Setiap pengiriman membuat baris baru, jadi kirim ulang ikut terhitung.
    const sent = await this.invitationsRepository.countCreatedAfter(
      workspaceId,
      new Date(now - HOUR_MS),
      executor,
    );
    if (sent >= MAX_INVITATIONS_PER_HOUR) {
      throw new AppError(429, {
        code: 'TOO_MANY_INVITATIONS',
        message: 'Batas 20 undangan per jam sudah tercapai. Coba lagi nanti.',
      });
    }

    await this.invitationsRepository.cancelForEmail(workspaceId, email, executor);
    const token = createSecretToken();
    const invitation = await this.invitationsRepository.create(
      {
        workspaceId,
        email,
        role,
        invitedBy,
        tokenHash: token.hash,
        expiresAt: new Date(now + INVITATION_LIFETIME_MS),
      },
      executor,
    );
    return { invitation, token: token.value };
  }

  /** Dipanggil setelah transaksi selesai, agar email tidak terkirim saat penyimpanan gagal. */
  private async send(
    inviter: CurrentUser,
    workspaceId: string,
    invitation: InvitationRow,
    token: string,
  ): Promise<Invitation> {
    const workspace = await this.workspacesRepository.findForUser(workspaceId, inviter.id);
    this.mailService.sendInBackground(
      invitationEmail({
        to: invitation.email,
        inviterName: inviter.name,
        workspaceName: workspace?.name ?? 'Orbit',
        webOrigin: this.env.WEB_ORIGIN,
        token,
      }),
    );
    return toInvitation(invitation);
  }

  private async answer(
    user: CurrentUser,
    token: string,
    status: 'accepted' | 'declined',
    executor: DatabaseExecutor,
  ) {
    const now = new Date();
    const tokenHash = hashSecretToken(token);
    const answered = await this.invitationsRepository.answer(
      { tokenHash, email: user.email, status, now },
      executor,
    );
    if (answered) {
      return answered;
    }
    if (await this.invitationsRepository.findByToken(tokenHash, now, executor)) {
      throw new AppError(403, {
        code: 'INVITATION_FOR_OTHER_EMAIL',
        message: 'Undangan ini untuk email lain. Masuk dengan email yang diundang.',
      });
    }
    throw invitationInvalidError();
  }
}

function toInvitation({ expiresAt, ...invitation }: InvitationRow): Invitation {
  return { ...invitation, expiresAt: expiresAt.toISOString() };
}

function invitationNotFoundError(): AppError {
  return new AppError(404, {
    code: 'NOT_FOUND',
    message: 'Undangan sudah dijawab atau dibatalkan.',
  });
}

function invitationInvalidError(): AppError {
  return new AppError(404, {
    code: 'INVITATION_INVALID',
    message: 'Undangan sudah dipakai, dibatalkan, atau kedaluwarsa. Minta undangan baru.',
  });
}
