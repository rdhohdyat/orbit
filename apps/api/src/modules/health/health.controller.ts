import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse } from '@nestjs/swagger';
import type { HealthResponse } from '@orbit/contracts';
import { Public } from '../sessions/session.decorators.js';
import { HealthService } from './health.service.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOkResponse({ description: 'API dan database berjalan' })
  @ApiServiceUnavailableResponse({ description: 'Database tidak dapat dihubungi' })
  check(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
