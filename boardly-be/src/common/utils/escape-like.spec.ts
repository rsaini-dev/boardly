import { escapeLike } from './escape-like';

describe('escapeLike', () => {
  it.each([
    ['plain text', 'plain text'],
    ['50%', '50\\%'],
    ['under_score', 'under\\_score'],
    ['back\\slash', 'back\\\\slash'],
    ['50%_done', '50\\%\\_done'],
  ])('escapes special characters in %s', (input, expected) => {
    expect(escapeLike(input)).toBe(expected);
  });
});