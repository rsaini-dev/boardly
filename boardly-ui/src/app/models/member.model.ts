import type { ProjectRole } from './project.model';

export interface ProjectMember {
  userId: string;
  name: string;
  email: string;
  role: ProjectRole;
}