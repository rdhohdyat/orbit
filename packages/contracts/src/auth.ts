import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email terlalu panjang.')
  .pipe(z.email('Tulis email yang valid, misalnya budi@contoh.id.'));

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Nama wajib diisi.')
  .max(80, 'Nama maksimal 80 karakter.');

const newPasswordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .max(128, 'Password maksimal 128 karakter.');

// Untuk password yang sudah ada, cukup pastikan diisi. Server yang menentukan
// apakah password itu benar.
const currentPasswordSchema = z
  .string()
  .min(1, 'Password wajib diisi.')
  .max(128, 'Password maksimal 128 karakter.');

export const tokenSchema = z.string().min(1).max(200);

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: currentPasswordSchema,
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Dipakai untuk lupa password dan kirim ulang verifikasi. */
export const emailRequestSchema = z.object({ email: emailSchema });
export type EmailRequestInput = z.infer<typeof emailRequestSchema>;

export const verifyEmailSchema = z.object({ token: tokenSchema });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resetPasswordSchema = z.object({
  token: tokenSchema,
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateProfileSchema = z.object({ name: nameSchema });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: newPasswordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Data akun yang aman dikirim ke browser. */
export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;
