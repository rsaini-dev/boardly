import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AuthUser } from '../auth.model';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('boardly_access_token');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.removeItem('boardly_access_token');
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('loads the current user from auth/me and updates the session user', () => {
    const user: AuthUser = {
      id: 'user-id',
      name: 'Sam Lee',
      email: 'sam@example.com',
    };

    service.getMe().subscribe();
    const request = httpTesting.expectOne(`${environment.apiUrl}/auth/me`);
    expect(request.request.method).toBe('GET');
    request.flush(user);

    expect(service.user()).toEqual(user);
  });

  it('restores a session from the refresh cookie when no access token is stored', async () => {
    const restored = service.restoreSession();
    const request = httpTesting.expectOne(`${environment.apiUrl}/auth/refresh`);

    expect(request.request.withCredentials).toBe(true);
    request.flush({
      user: { id: 'user-id', name: 'Sam Lee', email: 'sam@example.com' },
      accessToken: 'restored-access-token',
    });

    await expect(restored).resolves.toEqual({
      id: 'user-id',
      name: 'Sam Lee',
      email: 'sam@example.com',
    });
    expect(service.token()).toBe('restored-access-token');
  });

  it('updates the signed-in user name', () => {
    const user: AuthUser = {
      id: 'user-id',
      name: 'Taylor Lee',
      email: 'sam@example.com',
    };

    service.updateName('Taylor Lee').subscribe();
    const request = httpTesting.expectOne(`${environment.apiUrl}/users/me`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ name: 'Taylor Lee' });
    request.flush(user);

    expect(service.user()).toEqual(user);
  });

  it('sends the current and new password to the password endpoint', () => {
    service
      .changePassword({
        currentPassword: 'current-password',
        newPassword: 'new-password',
      })
      .subscribe();

    const request = httpTesting.expectOne(`${environment.apiUrl}/auth/change-password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      currentPassword: 'current-password',
      newPassword: 'new-password',
    });
    request.flush(null);
  });
});
