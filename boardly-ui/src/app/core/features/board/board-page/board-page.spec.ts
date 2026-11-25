import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { of, throwError } from 'rxjs';
import { Issue, Page } from '../../../../models/issue.model';
import { Project } from '../../../../models/project.model';
import { MemberService } from '../../../services/member.service';
import { IssuesService } from '../../../services/issue.service';
import { ProjectsService } from '../../../services/project.service';
import { BoardPage } from './board-page';

const project: Project = {
  id: 'project-id',
  name: 'Boardly',
  key: 'BRD',
  description: null,
  issueCounter: 0,
  ownerId: 'owner-id',
  createdAt: '',
  updatedAt: '',
  role: 'admin',
};

const createIssue = (number: number): Issue => ({
  id: `issue-${number}`,
  key: `BRD-${number}`,
  number,
  title: `Issue ${number}`,
  description: null,
  type: 'task',
  status: 'todo',
  allowedStatuses: ['done'],
  priority: 'medium',
  position: number,
  assigneeId: null,
  reporterId: 'owner-id',
  createdAt: '',
  updatedAt: '',
  labels: [],
});

describe('BoardPage', () => {
  let component: BoardPage;
  let fixture: ComponentFixture<BoardPage>;
  let issueListCalls: number;
  let changeStatusResult: ReturnType<IssuesService['changeStatus']>;

  beforeEach(async () => {
    issueListCalls = 0;
    changeStatusResult = of(createIssue(1));
    const emptyPage: Page<Issue> = {
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    };

    await TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'project-id' } } },
        },
        {
          provide: ProjectsService,
          useValue: { getProjectIssueById: () => of(project) },
        },
        {
          provide: IssuesService,
          useValue: {
            list: () => {
              issueListCalls++;
              return of(emptyPage);
            },
            changeStatus: () => changeStatusResult,
          },
        },
        { provide: MemberService, useValue: { list: () => of([]) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BoardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows how many issues are omitted when the response is incomplete', () => {
    component.issues.set(
      Array.from({ length: 100 }, (_, index) => createIssue(index + 1)),
    );
    component.total.set(101);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Showing the first 100 of 101 issues.',
    );
  });

  it('shows the matching icon beside each issue type label', () => {
    component.issues.set([
      { ...createIssue(1), type: 'task' },
      { ...createIssue(2), type: 'bug' },
      { ...createIssue(3), type: 'story' },
    ]);
    fixture.detectChanges();

    for (const type of ['task', 'bug', 'story']) {
      const chip: HTMLElement =
        fixture.nativeElement.querySelector(`.chip.type-${type}`);
      expect(chip.querySelector('.type-icon svg')).not.toBeNull();
      expect(chip.textContent?.trim()).toContain(type.toUpperCase());
    }

    expect(
      fixture.nativeElement.querySelector('.chip.type-story .feature-icon'),
    ).not.toBeNull();
  });

  it('filters assigned issues by multiple selected members and clears when all are deselected', () => {
    const aliceIssue = { ...createIssue(1), assigneeId: 'alice-id' };
    const bobIssue = { ...createIssue(2), assigneeId: 'bob-id' };
    const unassignedIssue = createIssue(3);
    component.issues.set([aliceIssue, bobIssue, unassignedIssue]);
    component.members.set([
      {
        userId: 'alice-id',
        name: 'Alice Admin',
        email: 'alice@example.com',
        role: 'admin',
      },
      {
        userId: 'bob-id',
        name: 'Bob Member',
        email: 'bob@example.com',
        role: 'member',
      },
    ]);
    fixture.detectChanges();

    component.toggleMemberFilter('alice-id');
    component.toggleMemberFilter('bob-id');
    fixture.detectChanges();
    expect(component.filteredIssues().map((issue) => issue.id)).toEqual([
      'issue-1',
      'issue-2',
    ]);
    expect(
      fixture.nativeElement.querySelector('[aria-label="Filter issues assigned to Alice Admin"]')
        .classList,
    ).toContain('active');

    component.toggleMemberFilter('alice-id');
    expect(component.filteredIssues().map((issue) => issue.id)).toEqual([
      'issue-2',
    ]);

    component.toggleMemberFilter('bob-id');
    expect(component.filteredIssues()).toEqual([
      aliceIssue,
      bobIssue,
      unassignedIssue,
    ]);
  });

  it('filters unassigned issues and combines the filter with selected members', () => {
    const aliceIssue = { ...createIssue(1), assigneeId: 'alice-id' };
    const unassignedIssue = createIssue(2);
    component.issues.set([aliceIssue, unassignedIssue]);
    component.members.set([
      {
        userId: 'alice-id',
        name: 'Alice Admin',
        email: 'alice@example.com',
        role: 'admin',
      },
    ]);
    fixture.detectChanges();

    component.toggleUnassignedFilter();
    expect(component.filteredIssues()).toEqual([unassignedIssue]);

    component.toggleMemberFilter('alice-id');
    expect(component.filteredIssues()).toEqual([aliceIssue, unassignedIssue]);

    component.toggleUnassignedFilter();
    expect(component.filteredIssues()).toEqual([aliceIssue]);
  });

  it('debounces board search and matches issue titles and keys', async () => {
    const reportIssue = {
      ...createIssue(1),
      title: 'Create reporting feature',
    };
    const bugIssue = {
      ...createIssue(2),
      key: 'BRD-20',
      title: 'Fix dashboard bug',
    };
    component.issues.set([reportIssue, bugIssue]);
    fixture.detectChanges();

    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('.board-search input');
    search.value = 'REPORT';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(component.filteredIssues()).toEqual([reportIssue, bugIssue]);
    await new Promise((resolve) => setTimeout(resolve, 275));
    fixture.detectChanges();
    expect(component.filteredIssues()).toEqual([reportIssue]);

    search.value = 'BRD-20';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 275));
    fixture.detectChanges();
    expect(component.filteredIssues()).toEqual([bugIssue]);
  });

  it('shows seven member avatars and lists every member in More', () => {
    component.members.set(
      Array.from({ length: 9 }, (_, index) => ({
        userId: `user-${index + 1}`,
        name: `Member ${index + 1}`,
        email: `member${index + 1}@example.com`,
        role: 'member' as const,
      })),
    );
    fixture.detectChanges();

    expect(component.visibleMembers()).toHaveLength(7);
    expect(component.hiddenMemberCount()).toBe(2);
    expect(
      fixture.nativeElement.querySelectorAll('.member-filters .member-filter'),
    ).toHaveLength(8);
    expect(fixture.nativeElement.querySelector('.member-more-button').textContent).toContain(
      'More +2',
    );

    const more: HTMLDetailsElement =
      fixture.nativeElement.querySelector('.member-more');
    more.open = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.member-list-item')).toHaveLength(9);

    fixture.nativeElement.querySelector('.member-list-item').click();
    expect(component.selectedMemberIds().has('user-1')).toBe(true);
    expect(more.open).toBe(true);
  });

  it('closes the More member panel when clicking outside it', () => {
    component.members.set(
      Array.from({ length: 9 }, (_, index) => ({
        userId: `user-${index + 1}`,
        name: `Member ${index + 1}`,
        email: `member${index + 1}@example.com`,
        role: 'member' as const,
      })),
    );
    fixture.detectChanges();

    const more: HTMLDetailsElement =
      fixture.nativeElement.querySelector('.member-more');
    more.open = true;
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(more.open).toBe(false);
  });

  it('reloads the board when another user has already moved an issue', () => {
    const issue = createIssue(1);
    component.issues.set([issue]);
    changeStatusResult = throwError(
      () =>
        new HttpErrorResponse({
          status: 409,
          error: { message: 'Issue status changed by another user' },
        }),
    );

    const dropEvent = {
      previousContainer: { data: 'todo' },
      container: { data: 'done' },
      item: { data: issue },
    } as unknown as CdkDragDrop<string, string, Issue>;
    component.onDrop(dropEvent);

    expect(issueListCalls).toBe(2);
    expect(component.moveError()).toBe('Issue status changed by another user');
  });
});
