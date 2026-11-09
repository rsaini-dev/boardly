import { IssueStatus } from './issues.enum';

// Record<IssueStatus, ...> makes the build fail if someone adds a new status
// without deciding where it can go.
export const ALLOWED_TRANSITIONS: Record<IssueStatus, readonly IssueStatus[]> = {
  [IssueStatus.TODO]: [IssueStatus.IN_PROGRESS],
  [IssueStatus.IN_PROGRESS]: [IssueStatus.TODO, IssueStatus.IN_REVIEW],
  [IssueStatus.IN_REVIEW]: [IssueStatus.IN_PROGRESS, IssueStatus.DONE],
  [IssueStatus.DONE]: [IssueStatus.IN_PROGRESS], // reopen
};

export function allowedNext(from: IssueStatus): readonly IssueStatus[] {
  return ALLOWED_TRANSITIONS[from];
}

export function canTransition(from: IssueStatus, to: IssueStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}