import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import {
  ISSUE_PRIORITY_OPTIONS,
  IssuePriority,
  IssueType,
  CreateIssueRequest,
} from '../../../../models/issue.model';
import { Project } from '../../../../models/project.model';
import { ProjectMember } from '../../../../models/member.model';
import { apiErrorMessage } from '../../../api-error';
import { IssuesService } from '../../../services/issue.service';
import { MemberService } from '../../../services/member.service';
import { ProjectsService } from '../../../services/project.service';
import { Location } from '@angular/common';

const ISSUE_TYPES: ReadonlyArray<{ value: IssueType; label: string }> = [
  { value: 'task', label: 'Task' },
  { value: 'bug', label: 'Bug' },
  { value: 'story', label: 'Story' },
];

@Component({
  selector: 'app-issue-create',
  imports: [ReactiveFormsModule, TitleCasePipe],
  templateUrl: './issue-create.html',
  styleUrl: './issue-create.css',
})
export class IssueCreate {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly projectsService = inject(ProjectsService);
  private readonly membersService = inject(MemberService);
  private readonly issuesService = inject(IssuesService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private membersSubscription?: Subscription;

  readonly form = this.fb.group({
    projectId: ['', Validators.required],
    title: ['', [Validators.required, Validators.maxLength(255)]],
    description: ['', Validators.maxLength(10000)],
    type: ['task' as IssueType, Validators.required],
    priority: ['medium' as IssuePriority, Validators.required],
    assigneeId: [''],
  });
  readonly selectedIssueType = toSignal(
    this.form.controls.type.valueChanges,
    { initialValue: this.form.controls.type.value },
  );
  readonly selectedIssueTypeLabel = computed(
    () =>
      ISSUE_TYPES.find((type) => type.value === this.selectedIssueType())?.label ??
      'Task',
  );
  readonly typeMenuOpen = signal(false);
  readonly projects = signal<Project[]>([]);
  readonly members = signal<ProjectMember[]>([]);
  readonly loadingProjects = signal(false);
  readonly loadingMembers = signal(false);
  readonly submitting = signal(false);
  readonly projectError = signal<string | null>(null);
  readonly memberError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly issueTypes = ISSUE_TYPES;
  readonly priorities = ISSUE_PRIORITY_OPTIONS;
  readonly availableProjects = computed(() =>
    this.projects().filter((project) => project.role !== 'viewer'),
  );

  ngOnInit(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.loadingProjects.set(true);
    this.projectError.set(null);
    this.projectsService
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingProjects.set(false)),
      )
      .subscribe({
        next: (projects) => this.projects.set(projects),
        error: (err: unknown) => this.projectError.set(apiErrorMessage(err)),
      });
  }

  projectChanged(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const projectId = target.value;

    this.membersSubscription?.unsubscribe();
    this.members.set([]);
    this.memberError.set(null);
    this.form.controls.assigneeId.setValue('');
    if (!projectId) return;

    this.loadingMembers.set(true);
    this.membersSubscription = this.membersService
      .list(projectId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingMembers.set(false)),
      )
      .subscribe({
        next: (members) => this.members.set(members),
        error: (err: unknown) => this.memberError.set(apiErrorMessage(err)),
      });
  }

  toggleTypeMenu(): void {
    this.typeMenuOpen.update((open) => !open);
  }

  selectIssueType(type: IssueType): void {
    this.form.controls.type.setValue(type);
    this.typeMenuOpen.set(false);
  }

  submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { projectId, title, description, type, priority, assigneeId } =
      this.form.getRawValue();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      this.form.controls.title.setErrors({ required: true });
      this.form.controls.title.markAsTouched();
      return;
    }

    const request: CreateIssueRequest = {
      title: trimmedTitle,
      type,
      priority,
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(assigneeId ? { assigneeId } : {}),
    };

    this.submitting.set(true);
    this.submitError.set(null);
    this.issuesService
      .create(projectId, request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (issue) =>
          void this.router.navigate([
            '/projects',
            projectId,
            'issues',
            issue.key,
          ]),
        error: (err: unknown) => this.submitError.set(apiErrorMessage(err)),
      });
  }

    cancel() {
    this.location.back();
  }
}
