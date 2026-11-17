import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services/auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

// TASK B: write guestGuard here (see section 8)

export const guestGuard : CanActivateFn = () => {
    const auth = inject(AuthService)
    const router = inject(Router)

    return auth.isLoggedIn()
        ? router.createUrlTree(['/projects'])
        : true;
}