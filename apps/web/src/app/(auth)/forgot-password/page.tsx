import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export const metadata: Metadata = { title: 'Lupa password · Orbit' };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
