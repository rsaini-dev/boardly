import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { IssuesService } from './issue.service';

describe('IssuesService', () => {
  let service: IssuesService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(IssuesService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('searches issues within a project using the q query parameter', () => {
    service.search('project-id', 'BRD-12').subscribe();

    const request = httpTesting.expectOne(
      `${environment.apiUrl}/projects/project-id/issues?q=BRD-12&limit=5`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      items: [],
      meta: { page: 1, limit: 5, total: 0, totalPages: 0 },
    });
  });

  it('lists issues assigned to the signed-in user with pagination', () => {
    service.listAssigned('project-id', 2).subscribe();

    const request = httpTesting.expectOne(
      `${environment.apiUrl}/projects/project-id/issues?assigneeId=me&page=2&limit=100`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      items: [],
      meta: { page: 2, limit: 100, total: 0, totalPages: 0 },
    });
  });
});
