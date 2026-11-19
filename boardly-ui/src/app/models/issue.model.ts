export type IssueStatus = 'todo' | 'in_progress' | 'in_review' | 'done';
export type IssueType = 'task' | 'bug' | 'story';
export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';

export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  critical: 'P0',
  high: 'P1',
  medium: 'P2',
  low: 'P3',
};

export const ISSUE_PRIORITY_OPTIONS: ReadonlyArray<{
  value: IssuePriority;
  label: string;
}> = [
  { value: 'critical', label: ISSUE_PRIORITY_LABELS.critical },
  { value: 'high', label: ISSUE_PRIORITY_LABELS.high },
  { value: 'medium', label: ISSUE_PRIORITY_LABELS.medium },
  { value: 'low', label: ISSUE_PRIORITY_LABELS.low },
];

export interface Label {
  id: string;
  name: string;
}

export interface Issue {
  id: string;
  key: string;
  number: number;
  title: string;
  description: string | null;
  type: IssueType;
  status: IssueStatus;
  allowedStatuses: IssueStatus[];
  priority: IssuePriority;
  position: number;
  assigneeId: string | null;
  reporterId: string;
  createdAt: string;
  updatedAt: string;
  labels: Label[];
}

export interface UpdateIssueRequest {
  title?: string;
  description?: string | null;
  type?: IssueType;
  priority?: IssuePriority;
  assigneeId?: string | null;
}

export interface CreateIssueRequest {
  title: string;
  description?: string;
  type?: IssueType;
  priority?: IssuePriority;
  assigneeId?: string;
}

export interface IssueComment {
  id: string;
  body: string;
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  action: string; // a plain string on purpose: new actions will appear (see Task A)
  issueNumber: number | null;
  meta: Record<string, unknown>;
  actor: { id: string; name: string };
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}