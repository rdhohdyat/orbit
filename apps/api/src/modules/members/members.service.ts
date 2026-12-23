import { Inject, Injectable } from '@nestjs/common';
import { canManageMembers, canTransferOwnership } from '@orbit/contracts';
import type { AssignableRole, Member, WorkspaceRole } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { DATABASE } from '../../database/database.module.js';
import type { Database, DatabaseExecutor } from '../../database/database.module.js';
import { AccessService, assertAllowed } from '../access/access.service.js';
import { InvitationsRepository } from '../invitations/invitations.repository.js';
import { WorkspacesRepository } from '../workspaces/workspaces.repository.js';
import { MembersRepository } from './members.repository.js';

@Injectable()
export class MembersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accessService: AccessService,
    private readonly membersRepository: MembersRepository,
    private readonly invitationsRepository: InvitationsRepository,
    private readonly workspacesRepository: WorkspacesRepository,
  ) {}

  async list(userId: string, workspaceId: string): Promise<Member[]> {
    await this.accessService.requireWorkspace(userId, workspaceId);
    return this.membersRepository.list(workspaceId);
  }

  async updateRole(
    userId: string,
    workspaceId: string,
    memberId: string,
    role: AssignableRole,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const actorRole = await this.lockAndReadRole(userId, workspaceId, tx);
      assertAllowed(canManageMembers(actorRole));
      if ((await this.requireMember(memberId, workspaceId, tx)) === 'owner') {
        throw new AppError(409, {
          code: 'OWNER_PROTECTED',
          message: 'Peran Owner hanya berubah lewat transfer kepemilikan.',
        });
      }

      await this.membersRepository.updateRole(workspaceId, memberId, role, tx);
      if (!canManageMembers(role)) {
        await this.revokeAccess(workspaceId, memberId, tx);
      }
    });
  }

  /** Mengeluarkan anggota lain, atau keluar sendiri jika ID-nya milik pemanggil. */
  async remove(userId: string, workspaceId: string, memberId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const actorRole = await this.lockAndReadRole(userId, workspaceId, tx);
      const isLeaving = userId === memberId;
      assertAllowed(isLeaving || canManageMembers(actorRole));

      if ((await this.requireMember(memberId, workspaceId, tx)) === 'owner') {
        throw isLeaving
          ? new AppError(409, {
              code: 'OWNER_MUST_TRANSFER',
              message: 'Tunjuk Owner pengganti sebelum keluar dari workspace.',
            })
          : new AppError(409, {
              code: 'OWNER_PROTECTED',
              message: 'Owner tidak bisa dikeluarkan dari workspace.',
            });
      }

      await this.membersRepository.remove(workspaceId, memberId, tx);
      await this.revokeAccess(workspaceId, memberId, tx);
    });
  }

  async transferOwnership(userId: string, workspaceId: string, memberId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const actorRole = await this.lockAndReadRole(userId, workspaceId, tx);
      assertAllowed(canTransferOwnership(actorRole));
      await this.requireMember(memberId, workspaceId, tx);

      // Owner lama diturunkan lebih dulu, karena database menolak dua Owner.
      await this.membersRepository.updateRole(workspaceId, userId, 'admin', tx);
      await this.membersRepository.updateRole(workspaceId, memberId, 'owner', tx);
    });
  }

  /** Peran dibaca setelah workspace terkunci, agar tidak berubah di tengah proses. */
  private async lockAndReadRole(
    userId: string,
    workspaceId: string,
    executor: DatabaseExecutor,
  ): Promise<WorkspaceRole> {
    await this.workspacesRepository.lock(workspaceId, executor);
    const access = await this.accessService.requireWorkspace(userId, workspaceId, executor);
    return access.role;
  }

  private async requireMember(
    memberId: string,
    workspaceId: string,
    executor: DatabaseExecutor,
  ): Promise<WorkspaceRole> {
    const role = await this.accessService.findRole(memberId, workspaceId, executor);
    if (!role) {
      throw new AppError(404, {
        code: 'NOT_FOUND',
        message: 'Orang ini sudah bukan anggota workspace.',
      });
    }
    return role;
  }

  /**
   * Membersihkan jejak akses lama: undangan yang ia kirim dan issue di proyek
   * yang tidak bisa ia buka lagi. Panggil setelah keanggotaannya diubah.
   */
  private async revokeAccess(
    workspaceId: string,
    memberId: string,
    executor: DatabaseExecutor,
  ): Promise<void> {
    await this.invitationsRepository.cancelSentBy(workspaceId, memberId, executor);
    await this.membersRepository.lockProjects(workspaceId, executor);
    await this.membersRepository.unassignOutsideProjects(workspaceId, memberId, executor);
  }
}
