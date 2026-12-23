import { AppError } from '../../common/app-error.js';

export function issueNotFoundError(): AppError {
  return new AppError(404, { code: 'NOT_FOUND', message: 'Issue tidak ditemukan.' });
}

export function versionConflictError(): AppError {
  return new AppError(409, {
    code: 'ISSUE_VERSION_CONFLICT',
    message: 'Issue ini sudah diubah orang lain. Muat versi terbaru, lalu coba lagi.',
  });
}

export function sprintNotActiveError(): AppError {
  return new AppError(409, {
    code: 'SPRINT_NOT_ACTIVE',
    message: 'Sprint ini tidak sedang berjalan. Muat ulang halaman.',
  });
}
