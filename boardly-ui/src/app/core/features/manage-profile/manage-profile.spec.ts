import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthUser } from '../../auth.model';
import { AuthService } from '../../services/auth.service';
import { IssuesService } from '../../services/issue.service';
import { ProjectsService } from '../../services/project.service';
import { Issue, Page } from '../../../models/issue.model';
import { Project } from '../../../models/project.model';
import { ManageProfile } from './manage-profile';

const user: AuthUser = {
  id: 'user-id',
  name: 'Sam Lee',
  email: 'sam@example.com',
};

const project: Project = {
  id: 'project-id',
  name: 'Boardly',
  key: 'BRD',
  description: null,
  issueCounter: 1,
  ownerId: user.id,
  createdAt: '',
  updatedAt: '',
  role: 'member',
};

const issue: Issue = {
  id: 'issue-id',
  key: 'BRD-1',
  number: 1,
  title: 'Build the profile page',
  description: null,
  type: 'task',
  status: 'in_progress',
  allowedStatuses: [],
  priority: 'medium',
  position: 0,
  assigneeId: user.id,
  reporterId: user.id,
  createdAt: '',
  updatedAt: '',
  labels: [],
};

const assignedIssues: Issue[] = [
  issue,
  { ...issue, id: 'bug-id', key: 'BRD-2', type: 'bug' },
  { ...issue, id: 'story-id', key: 'BRD-3', type: 'story' },
];

describe('ManageProfile', () => {
  let fixture: ComponentFixture<ManageProfile>;
  let authService: {
    getMe: ReturnType<typeof vi.fn>;
    updateName: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
  };
  let listAssigned: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    authService = {
      getMe: vi.fn(() => of(user)),
      updateName: vi.fn((name: string) => of({ ...user, name })),
      changePassword: vi.fn(() => of(undefined)),
    };
    listAssigned = vi.fn((_projectId: string, page = 1) => {
      const response: Page<Issue> = {
        items: page === 1 ? assignedIssues : [],
        meta: { page, limit: 100, total: assignedIssues.length, totalPages: 1 },
      };
      return of(response);
    });

    await TestBed.configureTestingModule({
      imports: [ManageProfile],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: ProjectsService, useValue: { list: () => of([project]) } },
        { provide: IssuesService, useValue: { listAssigned } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManageProfile);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads the current profile and project issues assigned to the user', () => {
    expect(authService.getMe).toHaveBeenCalledOnce();
    expect(listAssigned).toHaveBeenCalledWith(project.id);
    expect(fixture.nativeElement.querySelector('.avatar').textContent.trim()).toBe('SL');
    expect(fixture.nativeElement.textContent).toContain(user.email);
    expect(fixture.nativeElement.textContent).toContain(project.name);
    expect(fixture.nativeElement.textContent).toContain(issue.title);
    expect(fixture.nativeElement.querySelector('.task-icon')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.bug-icon')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.feature-icon')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.issue-list a').getAttribute('href')).toBe(
      `/projects/${project.id}/issues/${issue.key}`,
    );
  });

  it('updates the profile name and password from the edit form', () => {
    fixture.nativeElement.querySelector('.edit-button').click();
    fixture.detectChanges();

    const nameInput: HTMLInputElement = fixture.nativeElement.querySelector('#profile-name');
    nameInput.value = 'Taylor Lee';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.nativeElement
      .querySelector('.edit-card form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(authService.updateName).toHaveBeenCalledWith('Taylor Lee');
    expect(fixture.nativeElement.querySelector('.profile-copy h2').textContent).toContain(
      'Taylor Lee',
    );

    const currentPassword: HTMLInputElement =
      fixture.nativeElement.querySelector('#current-password');
    currentPassword.value = 'current-password';
    currentPassword.dispatchEvent(new Event('input', { bubbles: true }));
    const newPassword: HTMLInputElement = fixture.nativeElement.querySelector('#new-password');
    newPassword.value = 'new-password';
    newPassword.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.nativeElement
      .querySelectorAll('.edit-card form')[1]
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(authService.changePassword).toHaveBeenCalledWith({
      currentPassword: 'current-password',
      newPassword: 'new-password',
    });
  });
});
