import { AuthHeading } from '@/components/auth/auth-heading';
import { TextLink } from '@/components/text-link';

/** Ditampilkan saat tautan dari email tidak memuat token. */
export function InvalidLink() {
  return (
    <>
      <AuthHeading
        title="Tautan tidak lengkap"
        description="Buka lagi tautan dari email, atau salin seluruh alamatnya ke browser."
      />
      <p className="text-sm">
        <TextLink href="/login">Kembali ke halaman masuk</TextLink>
      </p>
    </>
  );
}
