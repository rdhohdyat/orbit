import { Inject, Injectable, Logger } from '@nestjs/common';

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Bagian Nodemailer yang dipakai Orbit. Tes menggantinya dengan kotak surat palsu. */
export interface MailTransport {
  sendMail(message: MailMessage & { from: string }): Promise<unknown>;
}

const FROM = 'Orbit <no-reply@orbit.local>';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(@Inject(MAIL_TRANSPORT) private readonly transport: MailTransport) {}

  /**
   * Mengirim email tanpa membuat pengguna menunggu. Pemanggil tidak diberi tahu
   * jika gagal: perbedaan waktu atau hasil bisa membocorkan email mana yang
   * terdaftar. Pengguna dapat meminta email dikirim ulang.
   */
  sendInBackground(message: MailMessage): void {
    this.transport.sendMail({ ...message, from: FROM }).catch((error: unknown) => {
      const reason = error instanceof Error ? error.name : 'tidak diketahui';
      this.logger.error(`Email "${message.subject}" gagal dikirim: ${reason}`);
    });
  }
}
