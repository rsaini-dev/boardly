import type { Issue, IssueStatus } from '../../../models/issue.model';

export const COLUMNS: readonly { status: IssueStatus; title: string }[] = [
  { status: 'todo', title: 'To do' },
  { status: 'in_progress', title: 'In progress' },
  { status: 'in_review', title: 'In review' },
  { status: 'done', title: 'Done' },
];

export function isKnownIssueStatus(status: string): status is IssueStatus {
  return COLUMNS.some((column) => column.status === status);
}

export interface BoardColumn {
  status: string;
  title: string;
  issues: Issue[];
}

export function groupIssuesByStatus(issues: readonly Issue[]): BoardColumn[] {
  const groupedIssues = new Map<string, Issue[]>(
    COLUMNS.map(({ status }) => [status, []]),
  );
  const additionalStatuses = new Set<string>();

  for (const issue of issues) {
    const status: string = issue.status;
    if (!groupedIssues.has(status)) {
      groupedIssues.set(status, []);
      additionalStatuses.add(status);
    }
    groupedIssues.get(status)?.push(issue);
  }

  const columns: BoardColumn[] = COLUMNS.map((column) => ({
    ...column,
    issues: groupedIssues.get(column.status) ?? [],
  }));

  // Keep API-added statuses visible as their own columns after the standard columns.
  for (const status of [...additionalStatuses].sort()) {
    columns.push({
      status,
      title: status
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase()),
      issues: groupedIssues.get(status) ?? [],
    });
  }

  for (const column of columns) {
    column.issues = [...column.issues].sort(
      (a, b) => a.position - b.position || a.number - b.number,
    );
  }

  return columns;
}