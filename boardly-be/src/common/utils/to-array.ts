// "?status=todo,done" and "?status=todo&status=done" both become ['todo', 'done']
export const toArray = ({ value }: { value: unknown }) =>
  value === undefined
    ? undefined
    : (Array.isArray(value) ? value : [value])
        .flatMap((v) => String(v).split(','))
        .map((s) => s.trim())
        .filter(Boolean);

// Query values are always strings. Don't use @Type(() => Boolean): it turns "false" into true.
export const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;