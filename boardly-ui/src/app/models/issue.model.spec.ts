import { describe, expect, it } from 'vitest';
import { ISSUE_PRIORITY_LABELS, ISSUE_PRIORITY_OPTIONS } from './issue.model';

describe('issue priority labels', () => {
  it('maps API priorities to their display labels', () => {
    expect(ISSUE_PRIORITY_LABELS).toEqual({
      critical: 'P0',
      high: 'P1',
      medium: 'P2',
      low: 'P3',
    });
  });

  it('keeps API priority values in display options', () => {
    expect(ISSUE_PRIORITY_OPTIONS).toEqual([
      { value: 'critical', label: 'P0' },
      { value: 'high', label: 'P1' },
      { value: 'medium', label: 'P2' },
      { value: 'low', label: 'P3' },
    ]);
  });
});
