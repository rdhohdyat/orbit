import type { MailMessage } from '../mail/mail.service.js';

interface InvitationEmailData {
  to: string;
  inviterName: string;
  workspaceName: string;
  webOrigin: string;
  token: string;
}

export function invitationEmail(data: InvitationEmailData): MailMessage {
  return {
    to: data.to,
    subject: 'Undangan bergabung di Orbit',
    text: `${data.inviterName} mengundang Anda ke workspace ${data.workspaceName}.

Buka tautan ini untuk menerima atau menolak:

${data.webOrigin}/invitation?token=${data.token}

Tautan berlaku 7 hari dan hanya untuk email ini. Abaikan jika Anda tidak mengenal pengirimnya.`,
  };
}
