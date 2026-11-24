import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Issue, IssueStatus, UpdateIssueRequest } from '../../../models/issue.model';
import { Project } from '../../../models/project.model';
import { ProjectMember } from '../../../models/member.model';
import { AuthService } from '../../services/auth.service';
import { IssuesService } from '../../services/issue.service';
import { MemberService } from '../../services/member.service';
import { ProjectsService } from '../../services/project.service';
import { CommentsService } from '../../services/comments.service';
import { IssueDetails } from './issue-details';

const project: Project = {
  id: 'project-id',
  name: 'Boardly',
  key: 'BRD',
  description: null,
  issueCounter: 1,
  ownerId: 'user-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  role: 'admin',
};

const issue: Issue = {
  id: 'issue-id',
  key: 'BRD-1',
  number: 1,
  title: 'Initial issue title',
  description: 'Issue description',
  type: 'task',
  status: 'todo',
  allowedStatuses: ['in_progress'],
  priority: 'medium',
  position: 0,
  assigneeId: 'user-1',
  reporterId: 'user-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  labels: [],
};

const members: ProjectMember[] = [
  {
    userId: 'user-1',
    name: 'Sam Lee',
    email: 'sam@example.com',
    role: 'admin',
  },
  {
    userId: 'user-2',
    name: 'Taylor Morgan',
    email: 'taylor@example.com',
    role: 'member',
  },
  {
    userId: 'user-3',
    name: 'Taylor Reed',
    email: 'taylor.reed@example.com',
    role: 'member',
  },
];

describe('IssueDetails', () => {
  let component: IssueDetails;
  let fixture: ComponentFixture<IssueDetails>;
  let updateRequests: UpdateIssueRequest[];
  let statusRequests: IssueStatus[];

  beforeEach(async () => {
    updateRequests = [];
    statusRequests = [];

    await TestBed.configureTestingModule({
      imports: [IssueDetails],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                projectId: 'project-id',
                ref: 'BRD-1',
              }),
            },
            paramMap: of(
              convertToParamMap({ projectId: 'project-id', ref: 'BRD-1' }),
            ),
          },
        },
        {
          provide: AuthService,
          useValue: { user: signal({ id: 'user-1', name: 'Sam Lee', email: 'sam@example.com' }) },
        },
        {
          provide: ProjectsService,
          useValue: { getProjectIssueById: () => of(project) },
        },
        {
          provide: IssuesService,
          useValue: {
            get: () => of(issue),
            update: (_projectId: string, _number: number, patch: UpdateIssueRequest) => {
              updateRequests.push(patch);
              return of({ ...issue, ...patch });
            },
            changeStatus: (_projectId: string, _number: number, status: IssueStatus) => {
              statusRequests.push(status);
              return of({
                ...issue,
                status,
                allowedStatuses: ['todo', 'in_review'] as IssueStatus[],
              });
            },
          },
        },
        { provide: MemberService, useValue: { list: () => of(members) } },
        {
          provide: CommentsService,
          useValue: { list: () => of([]), create: () => of({}) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueDetails);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads the issue into the two-column details layout', () => {
    expect(component.issue()?.key).toBe('BRD-1');
    expect(fixture.nativeElement.querySelector('.main')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.side')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.key-details').open,
    ).toBe(true);
    expect(
      fixture.nativeElement.querySelector('.properties-details').open,
    ).toBe(true);
    expect(
      fixture.nativeElement.querySelector('.activity-details').open,
    ).toBe(true);
    expect(
      fixture.nativeElement.querySelectorAll('.details-chevron'),
    ).toHaveLength(3);
    expect(fixture.nativeElement.textContent).toContain('Sam Lee');
    expect(
      fixture.nativeElement.querySelector('.reporter-avatar')?.textContent?.trim(),
    ).toBe('SL');
    expect(
      fixture.nativeElement.querySelector('.reporter-info')?.textContent,
    ).toContain('Sam Lee');
    expect(fixture.nativeElement.textContent).toContain('Parent issue / feature');
    expect(fixture.nativeElement.textContent).toContain('Due date');
  });

  it('shows the current assignee in the search field and hides its label', () => {
    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('#assignee-search');
    expect(search.value).toBe('Sam Lee');
    expect(search.placeholder).toBe('Search');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Search project members',
    );
    expect(
      fixture.nativeElement.querySelector('.assignee-picker .assignee-avatar')
        ?.textContent?.trim(),
    ).toBe('SL');
    expect(
      fixture.nativeElement.querySelector('.assignee-suggestions'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.assignee-no-results'),
    ).toBeNull();
  });

  it('lets the user collapse and expand the activity section', () => {
    const activity: HTMLDetailsElement =
      fixture.nativeElement.querySelector('.activity-details');
    const summary = activity.querySelector('summary');
    if (!summary) throw new Error('Activity summary was not rendered');

    expect(activity.open).toBe(true);
    summary.click();
    expect(activity.open).toBe(false);
    summary.click();
    expect(activity.open).toBe(true);
  });

  it('opens the title editor on double-click and saves the title', () => {
    fixture.nativeElement
      .querySelector('.issue-title')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(component.editing()).toBe('title');
    component.titleControl.setValue('Updated title');
    component.saveTitle();

    expect(updateRequests).toEqual([{ title: 'Updated title' }]);
    expect(component.issue()?.title).toBe('Updated title');
  });

  it('uses accessible icon buttons for the title editor actions', () => {
    fixture.nativeElement
      .querySelector('.issue-title')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> =
      fixture.nativeElement.querySelectorAll('.title-editor-actions button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].getAttribute('aria-label')).toBe('Save title');
    expect(buttons[1].getAttribute('aria-label')).toBe('Cancel title edit');
    expect(buttons[0].querySelector('svg')).not.toBeNull();
    expect(buttons[1].querySelector('svg')).not.toBeNull();
  });

  it('opens the description editor on double-click and saves the description', () => {
    fixture.nativeElement
      .querySelector('.description')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(component.editing()).toBe('description');
    component.descriptionControl.setValue('Updated description');
    component.saveDescription();

    expect(updateRequests).toEqual([{ description: 'Updated description' }]);
    expect(component.issue()?.description).toBe('Updated description');
  });

  it('changes status using the available transitions', async () => {
    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector('#issue-status');
    select.value = 'in_progress';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();

    expect(statusRequests).toEqual(['in_progress']);
    expect(component.issue()?.status).toBe('in_progress');
  });

  it('filters assignee suggestions by name and shows initials with full names', () => {
    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('#assignee-search');
    search.value = 'tay';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const suggestions: NodeListOf<HTMLElement> =
      fixture.nativeElement.querySelectorAll('.assignee-suggestions button');
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0].textContent).toContain('TM');
    expect(suggestions[0].textContent).toContain('Taylor Morgan');
    expect(suggestions[1].textContent).toContain('TR');
    expect(suggestions[1].textContent).toContain('Taylor Reed');
  });

  it('restores the current assignee when focus leaves the picker', () => {
    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('#assignee-search');
    const outside = fixture.nativeElement.querySelector('.main');
    component.assigneeSearchControl.setValue('Taylor');
    search.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }),
    );

    expect(component.assigneeSearchControl.value).toBe('Sam Lee');
  });

  it('keeps the search when focus moves to an assignee suggestion', () => {
    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('#assignee-search');
    component.assigneeSearchControl.setValue('Taylor');
    fixture.detectChanges();
    const suggestion: HTMLButtonElement =
      fixture.nativeElement.querySelector('.assignee-suggestions button');
    search.dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: suggestion,
      }),
    );

    expect(component.assigneeSearchControl.value).toBe('Taylor');
  });

  it('updates the issue assignee when a suggested member is selected', () => {
    component.selectAssignee(members[1]);

    expect(updateRequests).toEqual([{ assigneeId: 'user-2' }]);
    expect(component.issue()?.assigneeId).toBe('user-2');
  });
});
