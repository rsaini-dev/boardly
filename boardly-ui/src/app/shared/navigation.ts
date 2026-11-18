export interface BreadcrumbItem {
  label: string;
  url?: string;
}

export interface BreadcrumbRoute {
  path: string;
  breadcrumbs: readonly BreadcrumbItem[];
}

export const BOARD_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: 'Projects', url: '/projects' },
  { label: 'Board' },
];

export const BREADCRUMB_ROUTES: readonly BreadcrumbRoute[] = [
  {
    path: '/projects',
    breadcrumbs: [{ label: 'Projects', url: '/projects' }],
  },
  {
    path: '/projects/new',
    breadcrumbs: [
      { label: 'Projects', url: '/projects' },
      { label: 'Create project' },
    ],
  },
  {
    path: '/projects/:projectId/board',
    breadcrumbs: BOARD_BREADCRUMBS,
  },
];