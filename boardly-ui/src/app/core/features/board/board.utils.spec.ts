import { describe, expect, it } from 'vitest';
import type { Issue, IssueStatus } from '../../../models/issue.model';
import { COLUMNS, groupIssuesByStatus } from './board.utils';

function makeIssue(
  number: number,
  status: string,
  position: number,
): Issue {
  return {
    id: `issue-${number}`,
    key: `BRD-${number}`,
    number,
    title: `Issue ${number}`,
    description: null,
    type: 'task',
    status: status as IssueStatus,
    allowedStatuses: ['todo', 'in_progress', 'in_review', 'done'],
    priority: 'medium',
    position,
    assigneeId: null,
    reporterId: 'user-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    labels: [],
  };
}

describe('groupIssuesByStatus', () => {
  it('returns every standard column in COLUMNS order, including empty columns', () => {
    const result = groupIssuesByStatus([makeIssue(1, 'todo', 0)]);

    expect(result.map(({ status }) => status)).toEqual(
      COLUMNS.map(({ status }) => status),
    );
    expect(result.find(({ status }) => status === 'in_progress')?.issues).toEqual(
      [],
    );
  });

  it('sorts each column by position, then issue number', () => {
    const result = groupIssuesByStatus([
      makeIssue(3, 'todo', 20),
      makeIssue(2, 'todo', 10),
      makeIssue(1, 'todo', 10),
    ]);

    expect(result[0].issues.map(({ number }) => number)).toEqual([1, 2, 3]);
  });

  it('does not mutate the input array', () => {
    const issues = Object.freeze([
      makeIssue(2, 'todo', 20),
      makeIssue(1, 'todo', 10),
    ]);
    const originalOrder = issues.map(({ number }) => number);

    groupIssuesByStatus(issues);

    expect(issues.map(({ number }) => number)).toEqual(originalOrder);
  });

  it('adds a separate, alphabetically ordered column for each unknown status', () => {
    const result = groupIssuesByStatus([
      makeIssue(1, 'blocked', 0),
      makeIssue(2, 'custom_status', 0),
    ]);

    expect(result.slice(COLUMNS.length)).toEqual([
      {
        status: 'blocked',
        title: 'Blocked',
        issues: [expect.objectContaining({ number: 1 })],
      },
      {
        status: 'custom_status',
        title: 'Custom Status',
        issues: [expect.objectContaining({ number: 2 })],
      },
    ]);
  });
});
