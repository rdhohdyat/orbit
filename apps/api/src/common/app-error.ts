import { HttpException } from '@nestjs/common';
import type { ApiError } from '@orbit/contracts';

/** Error yang memang diperkirakan terjadi. Pesannya boleh dilihat pengguna. */
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly body: ApiError,
  ) {
    super(body, status);
  }
}
