import { Injectable, Logger } from '@nestjs/common';
import type { HealthResponse } from '@orbit/contracts';
import { AppError } from '../../common/app-error.js';
import { HealthRepository } from './health.repository.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly healthRepository: HealthRepository) {}

  async check(): Promise<HealthResponse> {
    try {
      await this.healthRepository.ping();
    } catch {
      this.logger.error('Database tidak dapat dihubungi');
      throw new AppError(503, {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database tidak dapat dihubungi.',
      });
    }
    return { status: 'ok', database: 'up' };
  }
}
