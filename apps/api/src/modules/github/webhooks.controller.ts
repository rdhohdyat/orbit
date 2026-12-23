import { Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../../common/app-error.js';
import { SkipOriginCheck } from '../../common/origin.guard.js';
import { Public } from '../sessions/session.decorators.js';
import { WebhooksService } from './webhooks.service.js';

/** Pengirimnya GitHub, bukan browser. Yang diperiksa adalah tanda tangannya. */
@Controller('webhooks/github')
@Public()
@SkipOriginCheck()
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  @HttpCode(202)
  async receive(@Req() request: Request): Promise<void> {
    const id = request.header('X-GitHub-Delivery');
    const event = request.header('X-GitHub-Event');
    const body: unknown = request.body;
    if (!id || !event || !Buffer.isBuffer(body)) {
      throw new AppError(400, {
        code: 'INVALID_WEBHOOK',
        message: 'Permintaan ini bukan webhook GitHub.',
      });
    }
    const signature = request.header('X-Hub-Signature-256') ?? '';
    await this.webhooksService.receive({ id, event, signature, body });
  }
}
