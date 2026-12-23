import type { WorkspaceRole } from './workspace.js';

/**
 * Matriks izin dari ORBIT.md bagian 3. API memakainya untuk menolak tindakan,
 * dan web memakainya untuk menyembunyikan tombol. Pengamannya tetap API.
 */
function isManager(role: WorkspaceRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canManageWorkspace(role: WorkspaceRole): boolean {
  return isManager(role);
}

/** Mengundang, mengubah peran, dan mengeluarkan anggota selain Owner. */
export function canManageMembers(role: WorkspaceRole): boolean {
  return isManager(role);
}

export function canTransferOwnership(role: WorkspaceRole): boolean {
  return role === 'owner';
}

export function canManageProjects(role: WorkspaceRole): boolean {
  return isManager(role);
}

export function canManageSprints(role: WorkspaceRole): boolean {
  return isManager(role);
}

/** Menghubungkan, menyinkronkan, dan memutuskan repositori GitHub. */
export function canManageRepositories(role: WorkspaceRole): boolean {
  return isManager(role);
}

/** Member hanya melihat proyek yang diikuti. */
export function canSeeAllProjects(role: WorkspaceRole): boolean {
  return isManager(role);
}

/** Member hanya boleh menghapus issue yang dibuatnya sendiri. */
export function canDeleteIssue(role: WorkspaceRole, isCreator: boolean): boolean {
  return isManager(role) || isCreator;
}
