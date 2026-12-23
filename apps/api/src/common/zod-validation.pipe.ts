import type { PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { AppError } from './app-error.js';

/**
 * Memvalidasi masukan dengan skema Zod.
 * Pemakaian: `@Body(new ZodValidationPipe(skema)) data: Tipe`
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }

    throw new AppError(400, {
      code: 'VALIDATION_FAILED',
      message: 'Data yang dikirim tidak valid.',
      details: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
