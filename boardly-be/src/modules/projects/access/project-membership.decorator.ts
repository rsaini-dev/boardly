import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { ProjectRequest } from './project.request';

// Gives a controller the membership the guard already loaded
export const ProjectMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<ProjectRequest>().membership,
);