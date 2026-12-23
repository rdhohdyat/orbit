import { Catch, HttpException, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { ApiError } from '@orbit/contracts';
import type { Response } from 'express';
import { AppError } from './app-error.js';

const KNOWN_STATUSES: Record<number, ApiError> = {
  400: { code: 'BAD_REQUEST', message: 'Permintaan tidak valid.' },
  401: { code: 'UNAUTHENTICATED', message: 'Silakan masuk terlebih dahulu.' },
  403: { code: 'FORBIDDEN', message: 'Anda tidak punya izin untuk tindakan ini.' },
  404: { code: 'NOT_FOUND', message: 'Data tidak ditemukan.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'Data yang dikirim terlalu besar.' },
  429: { code: 'TOO_MANY_REQUESTS', message: 'Terlalu banyak percobaan. Coba lagi nanti.' },
};

const INTERNAL_ERROR: ApiError = {
  code: 'INTERNAL_ERROR',
  message: 'Terjadi kesalahan di server. Coba lagi nanti.',
};

/** Mengubah semua error menjadi bentuk ApiError tanpa membocorkan detail internal. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof AppError) {
      response.status(exception.getStatus()).json(exception.body);
      return;
    }

    const status = getClientErrorStatus(exception);
    if (status !== undefined) {
      const body = KNOWN_STATUSES[status] ?? {
        code: 'REQUEST_FAILED',
        message: 'Permintaan tidak dapat diproses.',
      };
      response.status(status).json(body);
      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : 'Error tidak dikenal');
    response.status(500).json(INTERNAL_ERROR);
  }
}

/** Mengambil status 4xx dari error NestJS atau Express, misalnya JSON yang rusak. */
function getClientErrorStatus(exception: unknown): number | undefined {
  let status: unknown;
  if (exception instanceof HttpException) {
    status = exception.getStatus();
  } else if (exception instanceof Error && 'status' in exception) {
    status = exception.status;
  }

  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}
