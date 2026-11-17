const DEFAULT_RETURN_URL = '/projects';

export function safeReturnUrl(candidate: string | null): string {
  const value = candidate?.trim();

  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return DEFAULT_RETURN_URL;
  }

  return value;
}