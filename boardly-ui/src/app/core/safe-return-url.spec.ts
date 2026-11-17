import { describe, expect, it } from 'vitest';
import { safeReturnUrl } from './safe-return-url';

describe('safeReturnUrl', () => {
  it.each([
    [null, '/projects'],
    ['', '/projects'],
    ['/projects', '/projects'],
    ['/projects/abc?tab=1', '/projects/abc?tab=1'],
    ['https://evil.com', '/projects'],
    ['//evil.com', '/projects'],
    ['/\\evil.com', '/projects'],
    ['javascript:alert(1)', '/projects'],
    ['projects', '/projects'],
  ])('returns the expected destination for %s', (value, expected) => {
    expect(safeReturnUrl(value)).toBe(expected);
  });
});
