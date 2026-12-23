import { Injectable, createParamDecorator } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { z } from 'zod';
import { AppError } from '../../common/app-error.js';
import type { AuthenticatedRequest } from '../sessions/session.guard.js';
import { AccessService } from './access.service.js';
import type { ProjectAccess } from './access.service.js';

type ProjectRequest = AuthenticatedRequest & { projectAccess?: ProjectAccess };

const paramsSchema = z.object({ workspaceId: z.uuid(), projectId: z.uuid() });

/**
 * Memeriksa akses untuk semua rute di dalam proyek. Hasilnya diambil controller
 * lewat `@CurrentProject()`, jadi setiap rute tidak perlu memeriksa sendiri.
 */
@Injectable()
export class ProjectAccessGuard implements CanActivate {
  constructor(private readonly accessService: AccessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ProjectRequest>();
    const params = paramsSchema.safeParse(request.params);
    if (!request.session || !params.success) {
      throw new AppError(404, { code: 'NOT_FOUND', message: 'Proyek tidak ditemukan.' });
    }

    const { workspaceId, projectId } = params.data;
    request.projectAccess = await this.accessService.requireProject(
      request.session.user.id,
      workspaceId,
      projectId,
    );
    return true;
  }
}

export const CurrentProject = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<ProjectRequest>();
  if (!request.projectAccess) {
    throw new Error('@CurrentProject() hanya bisa dipakai bersama ProjectAccessGuard');
  }
  return request.projectAccess;
});
