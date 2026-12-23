const STORAGE_KEY = 'orbit:invitation';

export function invitationPath(token: string): string {
  return `/invitation?token=${encodeURIComponent(token)}`;
}

/**
 * Mengingat undangan selama penerima masuk atau membuat akun. Memakai
 * localStorage karena tautan verifikasi email biasanya terbuka di tab baru.
 */
export function rememberInvitation(token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    // Penyimpanan bisa dimatikan. Undangan tetap bisa dibuka lagi dari email.
  }
}

/** Halaman setelah berhasil masuk. Undangan hanya dibuka otomatis satu kali. */
export function takePathAfterLogin(): string {
  try {
    const token = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    return token ? invitationPath(token) : '/';
  } catch {
    return '/';
  }
}
