// In LIKE/ILIKE, % and _ are wildcards and \ is the escape character.
// Without this, searching for "50%" or "_" matches almost everything.
export const escapeLike = (input: string): string => input.replace(/[\\%_]/g, '\\$&');
