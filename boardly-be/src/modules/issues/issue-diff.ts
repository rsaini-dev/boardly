import type { Issue } from './issue.entity';

type DiffableIssue = Pick<
  Issue,
  'title' | 'description' | 'type' | 'priority' | 'assigneeId'
>;

type IssueFieldChanges = {
  [Field in keyof DiffableIssue]?: {
    from: DiffableIssue[Field];
    to: DiffableIssue[Field];
  };
};

export function diffIssueFields(
  before: DiffableIssue,
  after: DiffableIssue,
): IssueFieldChanges {
  const changes: IssueFieldChanges = {};

  if (before.title !== after.title) {
    changes.title = { from: before.title, to: after.title };
  }
  if (before.description !== after.description) {
    changes.description = {
      from: before.description,
      to: after.description,
    };
  }
  if (before.type !== after.type) {
    changes.type = { from: before.type, to: after.type };
  }
  if (before.priority !== after.priority) {
    changes.priority = { from: before.priority, to: after.priority };
  }
  if (before.assigneeId !== after.assigneeId) {
    changes.assigneeId = { from: before.assigneeId, to: after.assigneeId };
  }

  return changes;
}