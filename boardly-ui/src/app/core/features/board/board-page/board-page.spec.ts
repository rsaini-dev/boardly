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
