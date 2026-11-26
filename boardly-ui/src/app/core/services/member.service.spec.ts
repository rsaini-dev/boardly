import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ProjectMemberSummary } from '../../models/member.model';
import { MemberService } from './member.service';

describe('MemberService', () => {
  let service: MemberService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MemberService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('loads project member and issue statistics for the requested project', () => {
    const response: ProjectMemberSummary = {
      total: 3,
      admin: 1,
      member: 1,
      viewer: 1,
      issues: { total: 4, task: 2, bug: 1, story: 1 },
      assignedIssueCounts: [{ userId: 'member-id', count: 2 }],
    };

    service.summary('project-id').subscribe((summary) => {
      expect(summary).toEqual(response);
    });

    const request = httpTesting.expectOne(
      `${environment.apiUrl}/projects/project-id/members/summary`,
    );
    expect(request.request.method).toBe('GET');
    request.flush(response);
  });

  it('updates roles and removes members within the requested project', () => {
    service.updateRole('project-id', 'member-id', 'viewer').subscribe();
    const roleRequest = httpTesting.expectOne(
      `${environment.apiUrl}/projects/project-id/members/member-id`,
    );
    expect(roleRequest.request.method).toBe('PATCH');
    expect(roleRequest.request.body).toEqual({ role: 'viewer' });
    roleRequest.flush({ userId: 'member-id', role: 'viewer' });

    service.remove('project-id', 'member-id').subscribe();
    const removeRequest = httpTesting.expectOne(
      `${environment.apiUrl}/projects/project-id/members/member-id`,
    );
    expect(removeRequest.request.method).toBe('DELETE');
    removeRequest.flush(null);
  });

  it('adds a member to the requested project with the selected role', () => {
    service.add('project-id', { email: 'member@example.com', role: 'member' }).subscribe();

    const request = httpTesting.expectOne(`${environment.apiUrl}/projects/project-id/members`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'member@example.com',
      role: 'member',
    });
    request.flush({
      userId: 'member-id',
      name: 'New Member',
      email: 'member@example.com',
      role: 'member',
    });
  });
});
