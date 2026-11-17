import { ValidatorFn } from '@angular/forms';

// Counts the length AFTER trimming, the same way the server sees the value
export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control) => {
    const value = control.value;
    if (typeof value !== 'string') return null;
    const length = value.trim().length;
    return length < min || length > max
      ? { trimmedLength: { min, max, actual: length } }
      : null;
  };
}