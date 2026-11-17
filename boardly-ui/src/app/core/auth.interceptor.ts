import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './services/auth.service';

// A wrong password on these endpoints returns 401 too, and must not log anyone out
const PUBLIC_PATHS = ['/auth/login', '/auth/register'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  // Only talk to our own API: never send the token to a third-party URL
  const isApiCall = req.url.startsWith(environment.apiUrl);
  const isPublic = PUBLIC_PATHS.some((path) => req.url.endsWith(path));
  const token = auth.token();

  const outgoing =
    isApiCall && token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isApiCall &&
        !isPublic
      ) {
        auth.expireSession();
      }
      return throwError(() => err);
    }),
  );
};