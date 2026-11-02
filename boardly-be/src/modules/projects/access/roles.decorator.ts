import { SetMetadata } from '@nestjs/common';
import { ProjectRole } from '../project-role.enum';

export const ROLES_KEY = 'roles';

// Usage: @Roles(ProjectRole.ADMIN, ProjectRole.MEMBER)
export const Roles = (...roles: ProjectRole[]) => SetMetadata(ROLES_KEY, roles);