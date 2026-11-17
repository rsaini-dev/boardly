import { describe, expect, it } from 'vitest';
import { PROJECT_KEY_PATTERN } from '../../../models/project.model';
import { suggestProjectKey } from './project-key';

describe('suggestProjectKey', () => {
  it.each([
    ['Boardly Roadmap Development', 'BRD1'],
    ['Boardly', 'B1'],
    ['  Boardly   Roadmap ', 'BR1'],
    ['', 'BRD1'],
    ['   ', 'BRD1'],
    ['123 !!!', 'BRD1'],
    ['Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliet', 'ABCDEFGHI1'],
  ])('suggests a valid key for %j', (projectName, expected) => {
    const key = suggestProjectKey(projectName);

    expect(key).toBe(expected);
    expect(PROJECT_KEY_PATTERN.test(key)).toBe(true);
  });
});
