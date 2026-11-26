import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { ProjectMember, ProjectMemberSummary } from '../../../models/member.model';
import { Project } from '../../../models/project.model';
import { AuthService } from '../../services/auth.service';
import { MemberService } from '../../services/member.service';
import { ProjectsService } from '../../services/project.service';
import { ConfirmationDialogData } from './confirmation-dialog';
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
  let memberListCalls: string[];
  let summaryCalls: string[];
  let addCalls: Array<{
    projectId: string;
    body: { email: string; role: string };
  }>;
  let pendingProject2Members: Subject<ProjectMember[]>;
  let pendingProject2Summary: Subject<ProjectMemberSummary>;
  let dialogResult: Subject<boolean | undefined>;
  let dialogCalls: Array<{
    component: unknown;
    config: {
      data: ConfirmationDialogData;
      role?: string;
      ariaLabel?: string;
    };
  }>;
  let roleUpdateCalls: Array<{ projectId: string; userId: string; role: string }>;
  let removeCalls: Array<{ projectId: string; userId: string }>;

  beforeEach(async () => {
    memberListCalls = [];
    summaryCalls = [];
    addCalls = [];
    pendingProject2Members = new Subject<ProjectMember[]>();
    pendingProject2Summary = new Subject<ProjectMemberSummary>();
    dialogResult = new Subject<boolean | undefined>();
    dialogCalls = [];
    roleUpdateCalls = [];
    removeCalls = [];

    await TestBed.configureTestingModule({
      imports: [ManageMamber],
      providers: [
        provideRouter([]),
        {
          provide: MatDialog,
          useValue: {
            open: (
              component: unknown,
              config: {
                data: ConfirmationDialogData;
                role?: string;
                ariaLabel?: string;
              },
            ) => {
              dialogCalls.push({ component, config });
              return { afterClosed: () => dialogResult.asObservable() };
            },
          },
        },
        {
          provide: AuthService,
          useValue: { user: signal({ id: 'owner-1', name: 'Sam Lee', email: 'sam@example.com' }) },
        },
        {
          provide: ProjectsService,
          useValue: {
            list: () => of([adminProject, secondAdminProject, memberProject]),
          },
        },
        {
          provide: MemberService,
          useValue: {
            list: (projectId: string) => {
              memberListCalls.push(projectId);
              return projectId === 'project-2'
                ? pendingProject2Members
                : of(projectMembers[projectId] ?? []);
            },
            summary: (projectId: string) => {
              summaryCalls.push(projectId);
              return projectId === 'project-2' ? pendingProject2Summary : of(summaries[projectId]);
            },
            add: (projectId: string, body: { email: string; role: string }) => {
              addCalls.push({ projectId, body });
              return of({
                userId: 'new-member',
                name: 'Jordan Member',
                email: body.email,
                role: body.role,
              });
            },
            updateRole: (projectId: string, userId: string, role: string) => {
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
    expect(memberListCalls).toEqual(['project-1']);
    expect(summaryCalls).toEqual(['project-1']);
    expect(fixture.nativeElement.querySelectorAll('.project-selector option')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Boardly');
    expect(fixture.nativeElement.textContent).toContain('Total users');
    expect(fixture.nativeElement.textContent).toContain('Total issues');
    expect(fixture.nativeElement.textContent).toContain('Taylor Morgan');
    expect(fixture.nativeElement.textContent).toContain('2');
  });

  it('loads project-specific statistics and members after selecting another project', () => {
    const selector: HTMLSelectElement = fixture.nativeElement.querySelector(
      '.project-selector select',
    );
    selector.value = 'project-2';
    selector.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(memberListCalls).toEqual(['project-1', 'project-2']);
    expect(summaryCalls).toEqual(['project-1', 'project-2']);
    expect(component.project()?.id).toBe('project-2');
    expect(selector.value).toBe('project-2');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Roadmap');

    pendingProject2Members.next(projectMembers['project-2']);
    pendingProject2Members.complete();
    pendingProject2Summary.next(summaries['project-2']);
    pendingProject2Summary.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.member-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Avery Owner');
  });

  it('updates a member role and the displayed project role totals', () => {
    const roleSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#role-member-1');
    expect(roleSelect.value).toBe('member');
    roleSelect.value = 'viewer';
    roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(roleUpdateCalls).toEqual([
      { projectId: 'project-1', userId: 'member-1', role: 'viewer' },
    ]);
    expect(component.members().find((member) => member.userId === 'member-1')?.role).toBe('viewer');
    expect(component.summary()?.member).toBe(0);
    expect(component.summary()?.viewer).toBe(1);
    expect(roleSelect.value).toBe('viewer');
  });

  it('adds a project member from the button beside the Members heading', () => {
    const addButton: HTMLButtonElement = fixture.nativeElement.querySelector('.add-member-button');
    expect(addButton.textContent).toContain('Add member');
    expect(addButton.querySelector('svg')).not.toBeNull();

    addButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.member-grid')).toBeNull();
    expect(fixture.nativeElement.querySelector('.add-member-form h3').textContent).toContain(
      'Add member',
    );

    const emailInput: HTMLInputElement = fixture.nativeElement.querySelector('#new-member-email');
    emailInput.value = 'jordan@example.com';
    emailInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.nativeElement
      .querySelector('.add-member-form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(addCalls).toEqual([
      {
        projectId: 'project-1',
        body: { email: 'jordan@example.com', role: 'member' },
      },
    ]);
    expect(component.members().map((member) => member.userId)).toContain('new-member');
    expect(component.summary()?.total).toBe(3);
    expect(component.summary()?.member).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('3 project members');
    expect(fixture.nativeElement.querySelector('.member-grid')).not.toBeNull();
  });

  it('removes a member from the selected project and updates its counts', () => {
    const removeButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[aria-label="Remove Taylor Morgan from project"]',
    );
    removeButton.click();
    fixture.detectChanges();

    expect(dialogCalls).toHaveLength(1);
    expect(dialogCalls[0].config.data.message).toContain('Remove Taylor Morgan from Boardly?');
    expect(removeCalls).toEqual([]);

    dialogResult.next(true);
    dialogResult.complete();
    fixture.detectChanges();

    expect(removeCalls).toEqual([{ projectId: 'project-1', userId: 'member-1' }]);
    expect(component.members().map((member) => member.userId)).toEqual(['owner-1']);
    expect(component.summary()?.total).toBe(1);
    expect(component.summary()?.member).toBe(0);
    expect(component.summary()?.assignedIssueCounts).toEqual([]);
  });

  it('does not remove a member when the confirmation dialog is cancelled', () => {
    const removeButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[aria-label="Remove Taylor Morgan from project"]',
    );
    removeButton.click();

    dialogResult.next(false);
    dialogResult.complete();

    expect(removeCalls).toEqual([]);
    expect(component.members().map((member) => member.userId)).toContain('member-1');
  });

  it('prevents changing or removing the project owner', () => {
    const roleSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#role-owner-1');
    const removeButton: HTMLButtonElement = fixture.nativeElement.querySelector(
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
