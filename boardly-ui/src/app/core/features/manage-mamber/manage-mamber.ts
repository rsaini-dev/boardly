import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin, Subscription } from 'rxjs';
import { apiErrorMessage } from '../../api-error';
import { AuthService } from '../../services/auth.service';
import { MemberService } from '../../services/member.service';
import { ProjectsService } from '../../services/project.service';
import { ProjectMember, ProjectMemberSummary } from '../../../models/member.model';
import type { Project, ProjectRole } from '../../../models/project.model';
import { ConfirmationDialog, ConfirmationDialogData } from './confirmation-dialog';

const PROJECT_ROLES: readonly { value: ProjectRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'member', label: 'Member' },
  { value: 'viewer', label: 'Viewer' },
];

interface ChartSegment {
  key: string;
  label: string;
  count: number;
}

function isProjectRole(value: string): value is ProjectRole {
  return PROJECT_ROLES.some((role) => role.value === value);
}

@Component({
  imports: [RouterLink],
  selector: 'app-manage-mamber',
  styleUrl: './manage-mamber.css',
  templateUrl: './manage-mamber.html',
})
export class ManageMamber implements OnInit {
  private readonly location = inject(Location);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);
  private readonly projectsService = inject(ProjectsService);
  private readonly membersService = inject(MemberService);
  private readonly destroyRef = inject(DestroyRef);
  private projectLoadSubscription?: Subscription;

  readonly adminProjects = signal<Project[]>([]);
  readonly selectedProjectId = signal('');
  readonly project = signal<Project | null>(null);
  readonly members = signal<ProjectMember[]>([]);
  readonly summary = signal<ProjectMemberSummary | null>(null);
  readonly projectDataLoading = signal(false);
  readonly pageState = signal<
    'loading-projects' | 'loading-project' | 'ready' | 'error' | 'no-admin-projects'
  >('loading-projects');
  readonly pageError = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);
  readonly roles = PROJECT_ROLES;
  readonly updatingMemberIds = signal<ReadonlySet<string>>(new Set());
  readonly removingMemberIds = signal<ReadonlySet<string>>(new Set());
  readonly addMemberOpen = signal(false);
  readonly addMemberEmail = signal('');
  readonly addMemberRole = signal<ProjectRole>('member');
  readonly addingMember = signal(false);
  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);

  readonly roleSegments = computed<ChartSegment[]>(() => {
    const summary = this.summary();
    if (!summary) return [];
    return [
      { key: 'admin', label: 'Admins', count: summary.admin },
      { key: 'member', label: 'Members', count: summary.member },
      { key: 'viewer', label: 'Viewers', count: summary.viewer },
    ];
  });
  readonly issueTypeSegments = computed<ChartSegment[]>(() => {
    const issues = this.summary()?.issues;
    if (!issues) return [];
    return [
      { key: 'task', label: 'Tasks', count: issues.task },
      { key: 'bug', label: 'Bugs', count: issues.bug },
      { key: 'story', label: 'Stories', count: issues.story },
    ];
  });

  ngOnInit(): void {
    this.loadAdminProjects();
  }

  loadAdminProjects(): void {
    this.pageState.set('loading-projects');
    this.pageError.set(null);
    this.projectsService
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (this.pageState() === 'loading-projects') {
            this.pageState.set('ready');
          }
        }),
      )
      .subscribe({
        next: (projects) => {
          const adminProjects = projects.filter((project) => project.role === 'admin');
          this.adminProjects.set(adminProjects);
          if (adminProjects.length === 0) {
            this.pageState.set('no-admin-projects');
            return;
          }
          this.loadProject(adminProjects[0].id);
        },
        error: (err: unknown) => {
          this.pageError.set(apiErrorMessage(err));
          this.pageState.set('error');
        },
      });
  }

  onProjectChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const project = this.adminProjects().find((candidate) => candidate.id === target.value);
    if (project) this.loadProject(project.id);
  }

  retry(): void {
    const project = this.adminProjects().find(
      (candidate) => candidate.id === this.selectedProjectId(),
    );
    if (project) this.loadProject(project.id);
    else this.loadAdminProjects();
  }

  goBack(): void {
    this.location.back();
  }

  openAddMember(): void {
    this.operationError.set(null);
    this.addMemberEmail.set('');
    this.addMemberRole.set('member');
    this.addMemberOpen.set(true);
  }

  closeAddMember(): void {
    if (this.addingMember()) return;
    this.addMemberOpen.set(false);
  }

  onAddMemberEmailInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.addMemberEmail.set(target.value);
    }
  }

  onAddMemberRoleChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement && isProjectRole(target.value)) {
      this.addMemberRole.set(target.value);
    }
  }

  addMember(): void {
    const project = this.project();
    const email = this.addMemberEmail().trim();
    if (!project || this.addingMember() || !email) return;

    this.operationError.set(null);
    this.addingMember.set(true);
    this.membersService
      .add(project.id, { email, role: this.addMemberRole() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.addingMember.set(false)),
      )
      .subscribe({
        next: (member) => {
          this.members.update((members) => [...members, member]);
          this.summary.update((summary) =>
            summary
              ? {
                  ...summary,
                  total: summary.total + 1,
                  [member.role]: summary[member.role] + 1,
                }
              : summary,
          );
          this.addMemberOpen.set(false);
          this.addMemberEmail.set('');
        },
        error: (err: unknown) => this.operationError.set(apiErrorMessage(err)),
      });
  }

  private loadProject(projectId: string): void {
    const selectedProject = this.adminProjects().find((candidate) => candidate.id === projectId);
    if (!selectedProject) return;

    const isInitialLoad = this.pageState() !== 'ready';
    this.projectLoadSubscription?.unsubscribe();
    this.selectedProjectId.set(projectId);
    this.project.set(selectedProject);
    this.members.set([]);
    this.summary.set(null);
    this.projectDataLoading.set(true);
    this.operationError.set(null);
    this.pageError.set(null);
    if (isInitialLoad) this.pageState.set('loading-project');

    this.projectLoadSubscription = forkJoin({
      members: this.membersService.list(projectId),
      summary: this.membersService.summary(projectId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ members, summary }) => {
          this.members.set(members);
          this.summary.set(summary);
          this.projectDataLoading.set(false);
          this.pageState.set('ready');
        },
        error: (err: unknown) => {
          this.projectDataLoading.set(false);
          if (isInitialLoad) {
            this.pageError.set(apiErrorMessage(err));
            this.pageState.set('error');
          } else {
            this.operationError.set(apiErrorMessage(err));
          }
        },
      });
  }

  percentage(count: number, total: number): number {
    return total > 0 ? (count / total) * 100 : 0;
  }

  memberInitials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  }

  assignedIssueCount(userId: string): number {
    return this.summary()?.assignedIssueCounts.find((entry) => entry.userId === userId)?.count ?? 0;
  }

  isProjectOwner(member: ProjectMember): boolean {
    return member.userId === this.project()?.ownerId;
  }

  canChangeRole(member: ProjectMember): boolean {
    return !this.isProjectOwner(member) && member.userId !== this.auth.user()?.id;
  }

  changeMemberRole(member: ProjectMember, event: Event): void {
    const target = event.target;
    const project = this.project();
    if (
      !(target instanceof HTMLSelectElement) ||
      !project ||
      !this.canChangeRole(member) ||
      !isProjectRole(target.value)
    ) {
      return;
    }

    const newRole = target.value;
    if (newRole === member.role) return;

    const previousRole = member.role;
    this.operationError.set(null);
    this.setBusyMember(this.updatingMemberIds, member.userId, true);
    this.membersService
      .updateRole(project.id, member.userId, newRole)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.setBusyMember(this.updatingMemberIds, member.userId, false)),
      )
      .subscribe({
        next: ({ role }) => {
          this.members.update((members) =>
            members.map((candidate) =>
              candidate.userId === member.userId ? { ...candidate, role } : candidate,
            ),
          );
          this.summary.update((summary) =>
            summary ? this.adjustRoleCounts(summary, previousRole, role) : summary,
          );
        },
        error: (err: unknown) => {
          target.value = member.role;
          this.operationError.set(apiErrorMessage(err));
        },
      });
  }

  removeMember(member: ProjectMember): void {
    const project = this.project();
    if (!project || this.isProjectOwner(member)) return;

    this.dialog
      .open<ConfirmationDialog, ConfirmationDialogData, boolean>(ConfirmationDialog, {
        data: {
          title: 'Remove project member?',
          message: `Remove ${member.name} from ${project.name}? They will lose access to the project.`,
          confirmText: 'Remove member',
        },
        role: 'alertdialog',
        ariaLabel: `Confirm removal of ${member.name}`,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (confirmed) this.removeMemberFromProject(member, project);
      });
  }

  private removeMemberFromProject(member: ProjectMember, project: Project): void {
    this.operationError.set(null);
    this.setBusyMember(this.removingMemberIds, member.userId, true);
    this.membersService
      .remove(project.id, member.userId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.setBusyMember(this.removingMemberIds, member.userId, false)),
      )
      .subscribe({
        next: () => {
          this.members.update((members) =>
            members.filter((candidate) => candidate.userId !== member.userId),
          );
          this.summary.update((summary) => {
            if (!summary) return summary;
            const roleCounts = { ...summary };
            roleCounts.total -= 1;
            roleCounts[member.role] -= 1;
            return {
              ...roleCounts,
              assignedIssueCounts: summary.assignedIssueCounts.filter(
                (entry) => entry.userId !== member.userId,
              ),
            };
          });
          if (member.userId === this.auth.user()?.id) this.loadAdminProjects();
        },
        error: (err: unknown) => this.operationError.set(apiErrorMessage(err)),
      });
  }

  private adjustRoleCounts(
    summary: ProjectMemberSummary,
    previousRole: ProjectRole,
    nextRole: ProjectRole,
  ): ProjectMemberSummary {
    const updated = { ...summary };
    updated[previousRole] -= 1;
    updated[nextRole] += 1;
    return updated;
  }

  private setBusyMember(
    target: typeof this.updatingMemberIds,
    userId: string,
    busy: boolean,
  ): void {
    target.update((current) => {
      const updated = new Set(current);
      if (busy) updated.add(userId);
      else updated.delete(userId);
      return updated;
    });
  }
}
