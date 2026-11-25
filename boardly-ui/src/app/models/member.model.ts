import type { ProjectRole } from './project.model';

export interface ProjectMember {
  userId: string;
  name: string;
  email: string;
  role: ProjectRole;
  joinedAt?: string;
}

export interface ProjectMemberSummary {
  total: number;
  admin: number;
  member: number;
  viewer: number;
  issues: {
    total: number;
    task: number;
    bug: number;
    story: number;
  };
  assignedIssueCounts: Array<{ userId: string; count: number }>;
}