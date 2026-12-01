import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('boardly_access_token');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.removeItem('boardly_access_token');
  });

  it('refreshes after a 401 and retries the API request with the new access token', () => {
    const http = TestBed.inject(HttpClient);
    let response: unknown;

    http.get(`${environment.apiUrl}/projects`).subscribe((value) => {
      response = value;
    });

    httpTesting
      .expectOne(`${environment.apiUrl}/projects`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    const refresh = httpTesting.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refresh.request.withCredentials).toBe(true);
    refresh.flush({
      user: { id: 'user-id', email: 'user@example.com', name: 'User' },
      accessToken: 'new-access-token',
    });

    const retry = httpTesting.expectOne(`${environment.apiUrl}/projects`);
    expect(retry.request.headers.get('Authorization')).toBe(
      'Bearer new-access-token',
    );
    expect(retry.request.withCredentials).toBe(true);
    retry.flush({ ok: true });

    expect(response).toEqual({ ok: true });
  });
});
