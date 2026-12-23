import type { MailMessage } from '../mail/mail.service.js';

export function verificationEmail(to: string, webOrigin: string, token: string): MailMessage {
  return {
    to,
    subject: 'Verifikasi email Orbit',
    text: `Buka tautan ini untuk memverifikasi email Anda:

${webOrigin}/verify-email?token=${token}

Tautan berlaku 24 jam. Abaikan email ini jika Anda tidak mendaftar di Orbit.`,
  };
}

export function alreadyRegisteredEmail(to: string, webOrigin: string): MailMessage {
  return {
    to,
    subject: 'Anda sudah punya akun Orbit',
    text: `Seseorang mencoba mendaftar di Orbit dengan email ini, tetapi akunnya sudah ada.

Masuk: ${webOrigin}/login
Lupa password: ${webOrigin}/forgot-password

Abaikan email ini jika bukan Anda yang mencoba mendaftar.`,
  };
}

export function resetPasswordEmail(to: string, webOrigin: string, token: string): MailMessage {
  return {
    to,
    subject: 'Reset password Orbit',
    text: `Buka tautan ini untuk membuat password baru:

${webOrigin}/reset-password?token=${token}

Tautan berlaku 1 jam dan hanya bisa dipakai sekali. Abaikan email ini jika Anda tidak memintanya.`,
  };
}
