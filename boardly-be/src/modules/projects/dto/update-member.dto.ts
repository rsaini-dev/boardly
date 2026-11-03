import { IsEnum } from 'class-validator';
import { ProjectRole } from '../project-role.enum';

export class UpdateMemberRoleDto {
  @IsEnum(ProjectRole)
  role: ProjectRole;
}