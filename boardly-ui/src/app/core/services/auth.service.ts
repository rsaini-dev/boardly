import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, firstValueFrom, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, AuthUser } from '../auth.model';

const TOKEN_KEY = 'boardly_access_token';

// Storage can throw (private mode, blocked cookies), so every access is guarded
function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(readToken());
  private readonly _user = signal<AuthUser | null>(null);

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._token() !== null);

  login(credentials: { email: string; password: string }): Observable<AuthUser> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, credentials).pipe(
      tap((res) => this.setSession(res)),
      map((res) => res.user),
    );
  }

  register(body: { email: string; name: string; password: string }): Observable<AuthUser> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/register`, body).pipe(
      tap((res) => this.setSession(res)),
      map((res) => res.user),
    );
  }

  // Runs once at startup: a stored token means "try to restore the session"
  restoreSession(): Promise<unknown> {
    if (!this._token()) return Promise.resolve(null);
    return firstValueFrom(
      this.getMe().pipe(
        catchError(() => of(null)), // the interceptor already cleared a bad token
      ),
    );
  }

  getMe(): Observable<AuthUser> {
    return this.http
      .get<AuthUser>(`${environment.apiUrl}/auth/me`)
      .pipe(tap((user) => this._user.set(user)));
  }

  updateName(name: string): Observable<AuthUser> {
    return this.http
      .patch<AuthUser>(`${environment.apiUrl}/users/me`, { name })
      .pipe(tap((user) => this._user.set(user)));
  }

  changePassword(body: { currentPassword: string; newPassword: string }): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/auth/change-password`, body);
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/login']);
  }

  // Called by the interceptor on a 401 from a protected endpoint
  expireSession(): void {
    this.clearSession();
    if (!this.router.url.startsWith('/login')) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    }
  }

  private setSession(res: AuthResponse): void {
    try {
      localStorage.setItem(TOKEN_KEY, res.accessToken);
    } catch {
      /* the session still works in memory until the page reloads */
    }
    this._token.set(res.accessToken);
    this._user.set(res.user);
  }

  private clearSession(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    this._token.set(null);
    this._user.set(null);
  }
}
