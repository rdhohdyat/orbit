import { AppError } from '../../common/app-error.js';

export function githubDisabledError(): AppError {
  return new AppError(409, {
    code: 'GITHUB_DISABLED',
    message: 'Integrasi GitHub belum diaktifkan di server ini.',
  });
}

export function githubNotLinkedError(): AppError {
  return new AppError(409, {
    code: 'GITHUB_NOT_LINKED',
    message: 'Tautkan akun GitHub Anda terlebih dahulu.',
  });
}

export function githubUnavailableError(): AppError {
  return new AppError(502, {
    code: 'GITHUB_UNAVAILABLE',
    message: 'GitHub sedang tidak bisa dihubungi. Coba lagi nanti.',
  });
}
