import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EMPTY, Observable, expand, finalize, forkJoin, map, of, switchMap, toArray } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthUser } from '../../auth.model';
import { apiErrorMessage } from '../../api-error';
import { AuthService } from '../../services/auth.service';
import { IssuesService } from '../../services/issue.service';
import { ProjectsService } from '../../services/project.service';
import { trimmedLength } from '../projects/validator';
import { Issue, Page } from '../../../models/issue.model';
import { Project } from '../../../models/project.model';

interface ProjectAssignments {
  project: Project;
  issues: Issue[];
}

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-manage-profile',
  styleUrl: './manage-profile.css',
  templateUrl: './manage-profile.html',
})
export class ManageProfile {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly issuesService = inject(IssuesService);
  private readonly projectsService = inject(ProjectsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly profile = signal<AuthUser | null>(null);
  readonly assignments = signal<ProjectAssignments[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly editing = signal(false);
  readonly savingName = signal(false);
  readonly savingPassword = signal(false);
  readonly nameError = signal<string | null>(null);
  readonly passwordError = signal<string | null>(null);
  readonly nameSaved = signal(false);
  readonly passwordSaved = signal(false);
  readonly initials = computed(() => {
    const words = this.profile()?.name.trim().split(/\s+/).filter(Boolean) ?? [];
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  });

  readonly nameForm = this.fb.group({
    name: ['', [Validators.required, trimmedLength(2, 100)]],
  });

  readonly passwordForm = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });

  constructor() {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.assignments.set([]);

    this.auth
      .getMe()
      .pipe(
        switchMap((user) => {
          this.profile.set(user);
          this.nameForm.controls.name.setValue(user.name);
          return this.projectsService.list();
        }),
        switchMap((projects) =>
          projects.length
            ? forkJoin(projects.map((project) => this.loadProjectAssignments(project)))
            : of([] as ProjectAssignments[]),
        ),
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (assignments) => this.assignments.set(assignments),
        error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
      });
  }

  toggleEditing(): void {
    if (this.editing()) {
      this.nameForm.controls.name.setValue(this.profile()?.name ?? '');
      this.passwordForm.reset();
    }
    this.nameError.set(null);
    this.passwordError.set(null);
    this.nameSaved.set(false);
    this.passwordSaved.set(false);
    this.editing.update((editing) => !editing);
  }

  saveName(): void {
    if (this.savingName()) return;
    if (this.nameForm.invalid) {
      this.nameForm.markAllAsTouched();
      return;
    }

    const name = this.nameForm.controls.name.value.trim();
    this.savingName.set(true);
    this.nameError.set(null);
    this.nameSaved.set(false);

    this.auth
      .updateName(name)
      .pipe(
        finalize(() => this.savingName.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.profile.set(user);
          this.nameForm.controls.name.setValue(user.name);
          this.nameSaved.set(true);
        },
        error: (err: unknown) => this.nameError.set(apiErrorMessage(err)),
      });
  }

  savePassword(): void {
    if (this.savingPassword()) return;
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword.set(true);
    this.passwordError.set(null);
    this.passwordSaved.set(false);

    this.auth
      .changePassword(this.passwordForm.getRawValue())
      .pipe(
        finalize(() => this.savingPassword.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.passwordForm.reset();
          this.passwordSaved.set(true);
        },
        error: (err: unknown) => this.passwordError.set(apiErrorMessage(err)),
      });
  }

  statusLabel(status: Issue['status']): string {
    return status.replace('_', ' ');
  }

  private loadProjectAssignments(project: Project): Observable<ProjectAssignments> {
    return this.issuesService.listAssigned(project.id).pipe(
      expand((page) =>
        page.meta.page < page.meta.totalPages
          ? this.issuesService.listAssigned(project.id, page.meta.page + 1)
          : EMPTY,
      ),
      toArray(),
      map((pages: Page<Issue>[]) => ({
        project,
        issues: pages.flatMap((page) => page.items),
      })),
    );
  }
}
