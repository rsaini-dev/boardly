import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { IssuesService } from '../../../core/services/issue.service';
import { ProjectsService } from '../../../core/services/project.service';
import { Issue, Page } from '../../../models/issue.model';
import { Project } from '../../../models/project.model';
import { Header } from './header';

const projects: Project[] = [
  {
    id: 'project-1',
    name: 'Boardly',
    key: 'BRD',
    description: null,
    issueCounter: 1,
    ownerId: 'owner-1',
    createdAt: '',
    updatedAt: '',
    role: 'admin',
  },
  {
    id: 'project-2',
    name: 'Roadmap',
    key: 'ROAD',
    description: null,
    issueCounter: 0,
    ownerId: 'owner-2',
    createdAt: '',
    updatedAt: '',
    role: 'member',
  },
];

const issue: Issue = {
  id: 'issue-1',
  key: 'BRD-12',
  number: 12,
  title: 'Searchable issue',
  description: null,
  type: 'task',
  status: 'todo',
  allowedStatuses: [],
  priority: 'medium',
  position: 0,
  assigneeId: null,
  reporterId: 'owner-1',
  createdAt: '',
  updatedAt: '',
  labels: [],
};

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let issueSearchCalls: Array<{ projectId: string; query: string }>;

  beforeEach(async () => {
    issueSearchCalls = [];
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([]),
        { provide: ProjectsService, useValue: { list: () => of(projects) } },
        {
          provide: IssuesService,
          useValue: {
            search: (projectId: string, query: string) => {
              issueSearchCalls.push({ projectId, query });
              const page: Page<Issue> = {
                items: projectId === 'project-1' ? [issue] : [],
                meta: {
                  page: 1,
                  limit: 5,
                  total: projectId === 'project-1' ? 1 : 0,
                  totalPages: 1,
                },
              };
              return of(page);
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: signal(true),
            user: signal({ id: 'user-id', name: 'Sam Lee', email: 'sam@example.com' }),
            logout: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows a centered search field and a create-project link for signed-in users', () => {
    const search: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
    const createLink: HTMLAnchorElement = fixture.nativeElement.querySelector('.create-button');

    expect(search).not.toBeNull();
    expect(createLink.getAttribute('href')).toBe('/projects/new');
  });

  it('searches accessible projects and links matching issues to their detail page', async () => {
    const search: HTMLInputElement = fixture.nativeElement.querySelector('input[type="search"]');
    search.value = 'BRD-12';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(issueSearchCalls).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    fixture.detectChanges();

    expect(issueSearchCalls).toEqual([
      { projectId: 'project-1', query: 'BRD-12' },
      { projectId: 'project-2', query: 'BRD-12' },
    ]);
    const result: HTMLAnchorElement = fixture.nativeElement.querySelector('.search-results li a');
    expect(result.textContent).toContain('BRD-12');
    expect(result.textContent).toContain('Searchable issue');
    expect(result.textContent).toContain('Boardly');
    expect(result.getAttribute('href')).toBe('/projects/project-1/issues/BRD-12');
  });
});
