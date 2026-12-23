'use client';

import { useState } from 'react';
import type { SubmitEvent } from 'react';
import type { ZodType } from 'zod';

type FieldErrors = Record<string, string>;

/**
 * Memvalidasi form dengan skema yang sama seperti di API. Nama skema harus
 * cocok dengan atribut `name` pada input.
 */
export function useZodForm<T>(schema: ZodType<T>, onValid: (values: T) => void) {
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));

    if (result.success) {
      setErrors({});
      onValid(result.data);
      return;
    }

    const nextErrors: FieldErrors = {};
    for (const issue of result.error.issues) {
      nextErrors[String(issue.path[0])] ??= issue.message;
    }
    setErrors(nextErrors);

    // Fokus ke isian pertama yang salah agar mudah diperbaiki.
    const invalidInput = [...form.elements].find(
      (element) => element instanceof HTMLInputElement && element.name in nextErrors,
    );
    if (invalidInput instanceof HTMLInputElement) {
      invalidInput.focus();
    }
  }

  return {
    errors,
    formProps: {
      onSubmit: handleSubmit,
      noValidate: true,
      // Jika form terkirim sebelum JavaScript siap, POST menjaga password
      // tidak muncul di alamat halaman.
      method: 'post',
    } as const,
  };
}
