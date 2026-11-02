import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { ProjectMembersService } from '../project-members/project-members.service';
import { ProjectRole } from '../project-role.enum';
import { ROLES_KEY } from './roles.decorator';
import type { ProjectRequest } from './project.request';

@Injectable()
export class ProjectAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly membersService: ProjectMembersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ProjectRequest>();

    // 1. Who is asking? (set earlier by the global JwtAuthGuard)
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException();
    }

    // 2. Which project? Validate here, because pipes run AFTER guards
    const projectId = request.params.projectId;
    if (typeof projectId !== 'string' || !isUUID(projectId)) {
      throw new BadRequestException('Invalid project id');
    }

    // 3. Are they a member? (throws 404 if not)
    const membership = await this.membersService.getMembershipOrFail(projectId, userId);

    // 4. Does the route demand specific roles? (no @Roles = any member may pass)
    const allowedRoles = this.reflector.getAllAndOverride<ProjectRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowedRoles?.length && !allowedRoles.includes(membership.role)) {
      throw new ForbiddenException('You do not have permission to do this');
    }

    // 5. Hand the membership to the controller so nobody queries it twice
    request.membership = membership;
    return true;
  }
}