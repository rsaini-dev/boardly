import { IssueStatus } from './issues.enum';
import { ALLOWED_TRANSITIONS, allowedNext, canTransition } from './issue-status.role';

describe('canTransition', () => {
  it.each([
    [IssueStatus.TODO, IssueStatus.IN_PROGRESS],
    [IssueStatus.IN_PROGRESS, IssueStatus.IN_REVIEW],
    // add the remaining allowed moves
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [IssueStatus.DONE, IssueStatus.TODO],
    // add the rejected moves
  ])('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});