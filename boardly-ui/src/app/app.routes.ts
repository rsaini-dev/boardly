import { Routes } from '@angular/router';
import { authGuard , guestGuard  } from './core/auth.gaurd';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],   // add once you've written it
    loadComponent: () =>
      import('./core/features/auth/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./core/features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'projects',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./core/features/projects/projects-page/projects-page').then(
        (m) => m.ProjectsPageComponent,
      ),
  },
  { path: '', pathMatch: 'full', redirectTo: 'projects' },
  { path: '**', redirectTo: 'projects' },
];