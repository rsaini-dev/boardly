import type { Request } from 'express';
import type { AuthUser } from '../../../common/types/auth-user.interface';
import type { ProjectMember } from '../project-members/project-member.entity';

export interface ProjectRequest extends Request {
  user?: AuthUser;           // set by JwtAuthGuard
  membership?: ProjectMember; // set by ProjectAccessGuard
}