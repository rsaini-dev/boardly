export type ProjectRole = 'admin' | 'member' | 'viewer';

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string | null;
  issueCounter: number; // issues ever created, not issues currently open
  ownerId: string;
  createdAt: string; // JSON has no Date type, so this is an ISO string
  updatedAt: string;
  role: ProjectRole; // the caller's role in this project
}

export interface CreateProjectRequest {
  name: string;
  key: string;
  description?: string;
}

// Mirrors CreateProjectDto on the server (which upper-cases before validating)
export const PROJECT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9]{1,9}$/;