import { PROJECT_KEY_PATTERN } from '../../../models/project.model';

const DEFAULT_PROJECT_KEY = 'BRD1';
const KEY_SUFFIX = '1';

export function suggestProjectKey(projectName: string): string {
  const initials = projectName
    .trim()
    .split(/\s+/)
    .map((word) => word.match(/[A-Za-z]/)?.[0]?.toUpperCase())
    .filter((initial): initial is string => initial !== undefined)
    .join('')
    .slice(0, 9);

  const suggestion = initials ? `${initials}${KEY_SUFFIX}` : DEFAULT_PROJECT_KEY;

  return PROJECT_KEY_PATTERN.test(suggestion) ? suggestion : DEFAULT_PROJECT_KEY;
}
