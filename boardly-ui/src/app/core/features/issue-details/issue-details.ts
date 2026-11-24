import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, distinctUntilChanged, finalize, forkJoin, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ProjectsService } from '../../services/project.service';
import { IssuesService } from '../../services/issue.service';
import { MemberService } from '../../services/member.service';
import { Project } from '../../../models/project.model';
import { Issue, IssueStatus, UpdateIssueRequest } from '../../../models/issue.model';
import { ProjectMember } from '../../../models/member.model';
import { trimmedLength } from '../projects/validator';
import { apiErrorMessage } from '../../api-error';
import { Comments } from './comments/comments';

const ISSUE_STATUSES: readonly IssueStatus[] = [
  'todo',
  'in_progress',
  'in_review',
  'done',
];

const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
};

function isIssueStatus(status: string): status is IssueStatus {
  return ISSUE_STATUSES.some((knownStatus) => knownStatus === status);
}

@Component({
  imports: [RouterLink, ReactiveFormsModule, Comments],
  selector: 'app-issue-details',
  styleUrl: './issue-details.css',
  templateUrl: './issue-details.html',
})
export class IssueDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly projectsService = inject(ProjectsService);
  private readonly issuesService = inject(IssuesService);
  private readonly membersService = inject(MemberService);
  private readonly destroyRef = inject(DestroyRef);

  readonly projectId = this.route.snapshot.paramMap.get('projectId')!;

  readonly project = signal<Project | null>(null);
  readonly issue = signal<Issue | null>(null);
  readonly members = signal<ProjectMember[]>([]);
  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly error = signal<string | null>(null);
  readonly editing = signal<'title' | 'summary' | 'description' | null>(null);
  readonly saving = signal(false);
  readonly statusSaving = signal(false);
  readonly fieldError = signal<string | null>(null);

  readonly titleControl = new FormControl('', {
    nonNullable: true,
    validators: [trimmedLength(1, 255)],
  });
  readonly descriptionControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(10000)],
  });
  readonly assigneeSearchControl = new FormControl('', { nonNullable: true });
  readonly assigneeSearch = toSignal(this.assigneeSearchControl.valueChanges, {
    initialValue: this.assigneeSearchControl.value,
  });

  readonly role = computed(() => this.project()?.role ?? null);
  readonly canEdit = computed(() => {
    const issue = this.issue();
    const userId = this.auth.user()?.id;
    if (!issue || !this.role() || this.role() === 'viewer') return false;
    return (
      this.role() === 'admin' ||
      issue.reporterId === userId ||
      issue.assigneeId === userId
    );
  });
  readonly canWork = computed(
    () => this.role() === 'admin' || this.role() === 'member',
  );
  readonly reporter = computed(() => {
    const reporterId = this.issue()?.reporterId;
    return this.members().find((member) => member.userId === reporterId) ?? null;
  });
  readonly assignee = computed(() => {
    const assigneeId = this.issue()?.assigneeId;
    return this.members().find((member) => member.userId === assigneeId) ?? null;
  });
  readonly matchingAssignees = computed(() => {
    const query = this.assigneeSearch().trim().toLocaleLowerCase();
    const currentAssigneeName = this.assignee()?.name.trim().toLocaleLowerCase();
    if (!query || query === currentAssigneeName) return [];
    return this.members().filter((member) =>
      member.name.trim().toLocaleLowerCase().includes(query),
    );
  });
  readonly assigneeSearchHasNoMatches = computed(() => {
    const query = this.assigneeSearch().trim().toLocaleLowerCase();
    const currentAssigneeName = this.assignee()?.name.trim().toLocaleLowerCase();
    return (
      query.length > 0 &&
      query !== currentAssigneeName &&
      this.matchingAssignees().length === 0
    );
  });
  readonly statusOptions = computed(() => {
    const issue = this.issue();
    if (!issue) return [];
    return [issue.status, ...issue.allowedStatuses].filter(
      (status, index, statuses) => statuses.indexOf(status) === index,
    );
  });

  private ref = '';
  private loadSub?: Subscription;

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('ref') ?? ''),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((ref) => {
        this.ref = ref;
        this.load();
      });
  }

  load(): void {
    this.loadSub?.unsubscribe();
    this.state.set('loading');
    this.error.set(null);
    this.editing.set(null);
    this.fieldError.set(null);

    this.loadSub = forkJoin({
      project: this.projectsService.getProjectIssueById(this.projectId),
      issue: this.issuesService.get(this.projectId, this.ref),
      members: this.membersService.list(this.projectId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ project, issue, members }) => {
          this.project.set(project);
          this.issue.set(issue);
          this.members.set(members);
          this.assigneeSearchControl.setValue(
            members.find((member) => member.userId === issue.assigneeId)?.name ??
              '',
          );
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.state.set('error');
        },
      });
  }

  statusLabel(status: IssueStatus): string {
    return ISSUE_STATUS_LABELS[status];
  }

  initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  }

  changeStatus(event: Event): void {
    const target = event.target;
    const issue = this.issue();
    if (
      !(target instanceof HTMLSelectElement) ||
      !issue ||
      !this.canWork() ||
      this.statusSaving()
    ) {
      return;
    }

    const status = target.value;
    if (
      !isIssueStatus(status) ||
      status === issue.status ||
      !issue.allowedStatuses.includes(status)
    ) {
      return;
    }

    this.fieldError.set(null);
    this.statusSaving.set(true);
    this.issuesService
      .changeStatus(this.projectId, issue.number, status)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.statusSaving.set(false)),
      )
      .subscribe({
        next: (updated) => this.issue.set(updated),
        error: (err: unknown) => this.fieldError.set(apiErrorMessage(err)),
      });
  }

  saveField(patch: UpdateIssueRequest): void {
    const issue = this.issue();
    if (!issue || this.saving()) return;

    this.saving.set(true);
    this.fieldError.set(null);
    this.issuesService
      .update(this.projectId, issue.number, patch)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.issue.set(updated);
          this.editing.set(null);
        },
        error: (err: unknown) => {
          this.fieldError.set(apiErrorMessage(err));
          if (Object.hasOwn(patch, 'assigneeId')) {
            this.assigneeSearchControl.setValue(
              this.assignee()?.name ?? '',
            );
          }
        },
      });
  }

  selectAssignee(member: ProjectMember): void {
    const issue = this.issue();
    if (!issue || !this.canEdit() || this.saving()) return;
    console.log("=> ", issue.assigneeId, member.userId);

    if (issue.assigneeId === member.userId) {
      this.assigneeSearchControl.setValue(member.name);
      return;
    }
    this.assigneeSearchControl.setValue(member.name);
    this.saveField({ assigneeId: member.userId });
  }

  onAssigneePickerFocusOut(event: FocusEvent): void {
    const picker = event.currentTarget;
    const nextTarget = event.relatedTarget;
    if (
      picker instanceof HTMLElement &&
      nextTarget instanceof Node &&
      picker.contains(nextTarget)
    ) {
      return;
    }

    this.assigneeSearchControl.setValue(this.assignee()?.name ?? '');
  }

  startEditTitle(field: 'title' | 'summary' = 'title'): void {
    const issue = this.issue();
    if (!issue || !this.canEdit()) return;
    this.titleControl.setValue(issue.title);
    this.fieldError.set(null);
    this.editing.set(field);
  }

  saveTitle(): void {
    const issue = this.issue();
    if (!issue) return;
    if (this.titleControl.invalid) {
      this.titleControl.markAsTouched();
      return;
    }

    const title = this.titleControl.value.trim();
    if (title === issue.title) {
      this.editing.set(null);
      return;
    }
    this.saveField({ title });
  }

  startEditDescription(): void {
    const issue = this.issue();
    if (!issue || !this.canEdit()) return;
    this.descriptionControl.setValue(issue.description ?? '');
    this.fieldError.set(null);
    this.editing.set('description');
  }

  saveDescription(): void {
    const issue = this.issue();
    if (!issue) return;
    if (this.descriptionControl.invalid) {
      this.descriptionControl.markAsTouched();
      return;
    }
    const description = this.descriptionControl.value.trim() || null;
    if (description === issue.description) {
      this.editing.set(null);
      return;
    }
    this.saveField({ description });
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.fieldError.set(null);
  }
}
