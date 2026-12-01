import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './services/auth.service';

// A wrong password on these endpoints returns 401 too, and must not log anyone out
const AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  // Only talk to our own API: never send the token to a third-party URL
  const isApiCall = req.url.startsWith(environment.apiUrl);
  const isAuthCall = AUTH_PATHS.some((path) => req.url.endsWith(path));
  const token = auth.token();

  const outgoing =
    isApiCall
      ? req.clone({
          withCredentials: true,
          ...(token
            ? { setHeaders: { Authorization: `Bearer ${token}` } }
            : {}),
        })
      : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isApiCall &&
        !isAuthCall
      ) {
        return auth.refreshAccessToken().pipe(
          switchMap((newToken) =>
            next(
              outgoing.clone({
                setHeaders: { Authorization: `Bearer ${newToken}` },
              }),
            ).pipe(
              catchError((retryError: unknown) => {
                if (
                  retryError instanceof HttpErrorResponse &&
                  retryError.status === 401
                ) {
                  auth.expireSession();
                }
                return throwError(() => retryError);
              }),
            ),
          ),
          catchError((refreshError: unknown) => {
            auth.expireSession();
            return throwError(() => refreshError);
          }),
        );
      }
      return throwError(() => err);
    }),
  );
};