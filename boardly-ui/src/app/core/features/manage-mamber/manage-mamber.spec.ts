import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ProjectMember, ProjectMemberSummary } from '../../../models/member.model';
import { Project } from '../../../models/project.model';
import { AuthService } from '../../services/auth.service';
import { MemberService } from '../../services/member.service';
import { ProjectsService } from '../../services/project.service';
import { ManageMamber } from './manage-mamber';

const adminProject: Project = {
  id: 'project-1',
  name: 'Boardly',
  key: 'BRD',
  description: null,
  issueCounter: 3,
  ownerId: 'owner-1',
  createdAt: '',
  updatedAt: '',
  role: 'admin',
};

const secondAdminProject: Project = {
  ...adminProject,
  id: 'project-2',
  name: 'Roadmap',
  key: 'ROAD',
  issueCounter: 2,
  ownerId: 'owner-2',
};

const memberProject: Project = {
  ...adminProject,
  id: 'project-3',
  name: 'Other project',
  key: 'OTH',
  role: 'member',
};

const projectMembers: Record<string, ProjectMember[]> = {
  'project-1': [
    { userId: 'owner-1', name: 'Sam Lee', email: 'sam@example.com', role: 'admin' },
    { userId: 'member-1', name: 'Taylor Morgan', email: 'taylor@example.com', role: 'member' },
  ],
  'project-2': [
    { userId: 'owner-2', name: 'Avery Owner', email: 'avery@example.com', role: 'admin' },
  ],
};

const summaries: Record<string, ProjectMemberSummary> = {
  'project-1': {
    total: 2,
    admin: 1,
    member: 1,
    viewer: 0,
    issues: { total: 3, task: 1, bug: 1, story: 1 },
    assignedIssueCounts: [{ userId: 'member-1', count: 2 }],
  },
  'project-2': {
    total: 1,
    admin: 1,
    member: 0,
    viewer: 0,
    issues: { total: 2, task: 0, bug: 1, story: 1 },
    assignedIssueCounts: [{ userId: 'owner-2', count: 1 }],
  },
};

describe('ManageMamber', () => {
  let component: ManageMamber;
  let fixture: ComponentFixture<ManageMamber>;
  let projectDetailCalls: string[];
  let memberListCalls: string[];
  let summaryCalls: string[];
  let roleUpdateCalls: Array<{ projectId: string; userId: string; role: string }>;
  let removeCalls: Array<{ projectId: string; userId: string }>;

  beforeEach(async () => {
    projectDetailCalls = [];
    memberListCalls = [];
    summaryCalls = [];
    roleUpdateCalls = [];
    removeCalls = [];

    await TestBed.configureTestingModule({
      imports: [ManageMamber],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { user: signal({ id: 'owner-1', name: 'Sam Lee', email: 'sam@example.com' }) },
        },
        {
          provide: ProjectsService,
          useValue: {
            list: () => of([adminProject, secondAdminProject, memberProject]),
            getProjectIssueById: (projectId: string) => {
              projectDetailCalls.push(projectId);
              return of(
                projectId === 'project-2' ? secondAdminProject : adminProject,
              );
            },
          },
        },
        {
          provide: MemberService,
          useValue: {
            list: (projectId: string) => {
              memberListCalls.push(projectId);
              return of(projectMembers[projectId] ?? []);
            },
            summary: (projectId: string) => {
              summaryCalls.push(projectId);
              return of(summaries[projectId]);
            },
            updateRole: (
              projectId: string,
              userId: string,
              role: string,
            ) => {
              roleUpdateCalls.push({ projectId, userId, role });
              return of({ userId, role });
            },
            remove: (projectId: string, userId: string) => {
              removeCalls.push({ projectId, userId });
              return of(undefined);
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManageMamber);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows admin projects and loads dashboard data only for the selected project', () => {
    expect(component.adminProjects().map((project) => project.id)).toEqual([
      'project-1',
      'project-2',
    ]);
    expect(projectDetailCalls).toEqual(['project-1']);
    expect(memberListCalls).toEqual(['project-1']);
    expect(summaryCalls).toEqual(['project-1']);
    expect(
      fixture.nativeElement.querySelectorAll('.project-selector option'),
    ).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain(
      'Boardly',
    );
    expect(fixture.nativeElement.textContent).toContain('Total users');
    expect(fixture.nativeElement.textContent).toContain('Total issues');
    expect(fixture.nativeElement.textContent).toContain('Taylor Morgan');
    expect(fixture.nativeElement.textContent).toContain('2');
  });

  it('loads project-specific statistics and members after selecting another project', () => {
    const selector: HTMLSelectElement =
      fixture.nativeElement.querySelector('.project-selector select');
    selector.value = 'project-2';
    selector.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(projectDetailCalls).toEqual(['project-1', 'project-2']);
    expect(memberListCalls).toEqual(['project-1', 'project-2']);
    expect(summaryCalls).toEqual(['project-1', 'project-2']);
    expect(component.project()?.id).toBe('project-2');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain(
      'Roadmap',
    );
    expect(fixture.nativeElement.querySelectorAll('.member-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Avery Owner');
  });

  it('updates a member role and the displayed project role totals', () => {
    const roleSelect: HTMLSelectElement =
      fixture.nativeElement.querySelector('#role-member-1');
    expect(roleSelect.value).toBe('member');
    roleSelect.value = 'viewer';
    roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(roleUpdateCalls).toEqual([
      { projectId: 'project-1', userId: 'member-1', role: 'viewer' },
    ]);
    expect(component.members().find((member) => member.userId === 'member-1')?.role)
      .toBe('viewer');
    expect(component.summary()?.member).toBe(0);
    expect(component.summary()?.viewer).toBe(1);
    expect(roleSelect.value).toBe('viewer');
  });

  it('removes a member from the selected project and updates its counts', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const removeButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="Remove Taylor Morgan from project"]',
      );
    removeButton.click();
    fixture.detectChanges();

    expect(removeCalls).toEqual([
      { projectId: 'project-1', userId: 'member-1' },
    ]);
    expect(component.members().map((member) => member.userId)).toEqual([
      'owner-1',
    ]);
    expect(component.summary()?.total).toBe(1);
    expect(component.summary()?.member).toBe(0);
    expect(component.summary()?.assignedIssueCounts).toEqual([]);
  });

  it('prevents changing or removing the project owner', () => {
    const roleSelect: HTMLSelectElement =
      fixture.nativeElement.querySelector('#role-owner-1');
    const removeButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[aria-label="Remove Sam Lee from project"]',
      );

    expect(roleSelect.disabled).toBe(true);
    expect(removeButton.disabled).toBe(true);
    expect(
      fixture.nativeElement.querySelector(
        '#role-owner-1 + .owner-note, .member-identity .owner-note',
      )?.textContent,
    ).toContain('Project owner');
  });

  it('navigates back to the previous location from the top-right button', () => {
    const location = TestBed.inject(Location);
    const back = vi.spyOn(location, 'back');
    fixture.nativeElement.querySelector('.back-button').click();

    expect(back).toHaveBeenCalledOnce();
  });
});
