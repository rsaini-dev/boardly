import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.gaurd';
import { Shell } from './shared/layout/shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard], // add once you've written it
    loadComponent: () => import('./core/features/auth/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./core/features/auth/register/register').then((m) => m.Register),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      {
        path: 'projects/new',
        loadComponent: () =>
          import('./core/features/projects/create-project/create-project').then(
            (m) => m.CreateProject,
          ),
      },
      {
        path: 'projects',
        loadComponent: () =>
          import('./core/features/projects/projects-page/projects-page').then(
            (m) => m.ProjectsPage,
          ),
      },
      {
        path: 'manage-members',
        loadComponent: () =>
          import('./core/features/manage-mamber/manage-mamber').then((m) => m.ManageMamber),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./core/features/manage-profile/manage-profile').then((m) => m.ManageProfile),
      },
      { path: '', pathMatch: 'full', redirectTo: 'projects' },

      {
        path: 'projects/:projectId/board',
        loadComponent: () =>
          import('./core/features/board/board-page/board-page').then((m) => m.BoardPage),
      },

      {
        path: 'projects/:projectId/issues/:ref',
        loadComponent: () =>
          import('./core/features/issue-details/issue-details').then((m) => m.IssueDetails),
      },
    ],
  },
  { path: '**', redirectTo: 'projects' },
];
