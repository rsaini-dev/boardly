import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { Issue } from '../../../../models/issue.model';
import { Project } from '../../../../models/project.model';
import { ProjectMember } from '../../../../models/member.model';
import { IssuesService } from '../../../services/issue.service';
import { MemberService } from '../../../services/member.service';
import { ProjectsService } from '../../../services/project.service';
import { IssueCreate } from './issue-create';

const project: Project = {
  id: 'project-1',
  name: 'Boardly',
  key: 'BRD',
  description: null,
  issueCounter: 0,
  ownerId: 'user-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  role: 'admin',
};

const member: ProjectMember = {
  userId: 'user-1',
  name: 'Sam Lee',
  email: 'sam@example.com',
  role: 'admin',
};

const createdIssue: Issue = {
  id: 'issue-1',
  key: 'BRD-1',
  number: 1,
  title: 'Add reporting',
  description: 'Build reporting feature',
  type: 'story',
  status: 'todo',
  allowedStatuses: [],
  priority: 'high',
  position: 1000,
  assigneeId: 'user-1',
  reporterId: 'user-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  labels: [],
};

describe('IssueCreate', () => {
  let fixture: ComponentFixture<IssueCreate>;
  let component: IssueCreate;
  let createRequests: Array<{ projectId: string; body: Record<string, string> }>;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createRequests = [];
    navigate = vi.fn();
    await TestBed.configureTestingModule({
      imports: [IssueCreate],
      providers: [
        {
          provide: ProjectsService,
          useValue: { list: () => of([project]) },
        },
        {
          provide: MemberService,
          useValue: { list: () => of([member]) },
        },
        {
          provide: IssuesService,
          useValue: {
            create: (projectId: string, body: Record<string, string>) => {
              createRequests.push({ projectId, body });
              return of(createdIssue);
            },
          },
        },
        { provide: Router, useValue: { navigate } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueCreate);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads project choices and only includes projects where the user can create issues', () => {
    expect(component.availableProjects()).toEqual([project]);
    expect(fixture.nativeElement.querySelector('#issue-project')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.issue-primary-fields #issue-title'),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.issue-primary-fields #issue-description'),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.issue-detail-fields')).not.toBeNull();
  });

  it('shows icons in the type picker and updates the reactive form on selection', () => {
    fixture.nativeElement.querySelector('.type-picker-trigger').click();
    fixture.detectChanges();

    const options: NodeListOf<HTMLButtonElement> =
      fixture.nativeElement.querySelectorAll('.type-picker-options [role="option"]');
    expect(options).toHaveLength(3);
    expect(options[0].querySelector('.type-icon')).not.toBeNull();
    options[1].click();
    fixture.detectChanges();

    expect(component.form.controls.type.value).toBe('bug');
    expect(component.typeMenuOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector('.type-picker-trigger').textContent).toContain(
      'Bug',
    );
  });

  it('creates an issue with the reactive form and navigates to it', () => {
    component.form.setValue({
      projectId: project.id,
      title: '  Add reporting  ',
      description: ' Build reporting feature ',
      type: 'story',
      priority: 'high',
      assigneeId: member.userId,
    });

    component.submit();

    expect(createRequests).toEqual([
      {
        projectId: project.id,
        body: {
          title: 'Add reporting',
          description: 'Build reporting feature',
          type: 'story',
          priority: 'high',
          assigneeId: member.userId,
        },
      },
    ]);
    expect(navigate).toHaveBeenCalledWith([
      '/projects',
      project.id,
      'issues',
      createdIssue.key,
    ]);
  });
});
