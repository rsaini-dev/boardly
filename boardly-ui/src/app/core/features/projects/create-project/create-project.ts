import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { apiErrorMessage } from '../../../api-error';
import { trimmedLength } from '../validator';
import { ProjectsService } from '../../../services/project.service';
import { PROJECT_KEY_PATTERN } from '../../../../models/project.model';
import { suggestProjectKey } from '../project-key';
import { Location } from '@angular/common';
import { IssueCreate } from '../../issues/issue-create/issue-create';

@Component({
  imports: [ReactiveFormsModule, MatCardModule, IssueCreate],
  selector: 'app-create-project',
  styleUrl: './create-project.css',
  templateUrl: './create-project.html',
})
export class CreateProject {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly projectsService = inject(ProjectsService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  readonly form = this.fb.group({
    name: ['', [Validators.required, trimmedLength(2, 100)]],
    key: ['BRD1', [Validators.required, Validators.pattern(PROJECT_KEY_PATTERN)]],
    description: ['', [Validators.maxLength(2000)]],
  });

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly mode = signal<'project' | 'feature'>('project');

  private keyWasEdited = false;

  updateSuggestedKey(): void {
    if (!this.keyWasEdited) {
      this.form.controls.key.setValue(suggestProjectKey(this.form.controls.name.value));
    }
  }

  markKeyAsEdited(): void {
    this.keyWasEdited = true;
    const keyControl = this.form.controls.key;
    const errors = keyControl.errors;
    if (errors?.['keyTaken']) {
      const remainingErrors = { ...errors };
      delete remainingErrors['keyTaken'];
      keyControl.setErrors(Object.keys(remainingErrors).length > 0 ? remainingErrors : null);
    }
  }

  setMode(mode: 'project' | 'feature'): void {
    this.mode.set(mode);
  }

  submit(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, key, description } = this.form.getRawValue();
    const trimmedDescription = description.trim();

    this.loading.set(true);
    this.error.set(null);

    this.projectsService
      .create({
        name: name.trim(),
        key: key.trim().toUpperCase(),
        // Omit it when blank, so the server stores "no description" instead of ''
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      })
      .subscribe({
        next: () => void this.router.navigate(['/projects']),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 409) {
            this.form.controls.key.setErrors({
              ...(this.form.controls.key.errors ?? {}),
              keyTaken: true,
            });
            this.form.controls.key.markAsTouched();
          } else {
            this.error.set(apiErrorMessage(err));
          }
          this.loading.set(false);
        },
      });
  }

  cancel() {
    this.location.back();
  }
}
