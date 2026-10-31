import { Transform } from 'class-transformer';
import { IsEmail, IsEnum } from 'class-validator';
import { ProjectRole } from '../project-role.enum';

export class AddMemberDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @IsEnum(ProjectRole)
  role: ProjectRole;
}