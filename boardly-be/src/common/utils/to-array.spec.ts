import { toArray, toBoolean } from './to-array';

describe('toArray', () => {
  it('returns undefined when the value is missing', () => {
    expect(toArray({ value: undefined })).toBeUndefined();
  });

  it('wraps a single value in an array', () => {
    expect(toArray({ value: 'todo' })).toEqual(['todo']);
  });

  it('splits comma-separated values and trims whitespace', () => {
    expect(toArray({ value: ' todo, done ' })).toEqual(['todo', 'done']);
  });

  it('handles repeated query values', () => {
    expect(toArray({ value: ['todo', 'done'] })).toEqual(['todo', 'done']);
  });

  it('splits and combines repeated comma-separated values', () => {
    expect(toArray({ value: ['todo,done', 'in progress'] })).toEqual([
      'todo',
      'done',
      'in progress',
    ]);
  });

  it('removes empty values', () => {
    expect(toArray({ value: 'todo,, done, ' })).toEqual(['todo', 'done']);
  });
});

describe('toBoolean', () => {
  it('converts the string "true" to true', () => {
    expect(toBoolean({ value: 'true' })).toBe(true);
  });

  it('converts the string "false" to false', () => {
    expect(toBoolean({ value: 'false' })).toBe(false);
  });

  it('leaves other values unchanged', () => {
    expect(toBoolean({ value: 'yes' })).toBe('yes');
    expect(toBoolean({ value: undefined })).toBeUndefined();
  });
});