import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { apiErrorMessage } from '../../../api-error';
import { Project } from '../../../../models/project.model';
import { ProjectsService } from '../../../services/project.service';

@Component({
  selector: 'app-projects-page',
  imports: [RouterLink, DatePipe, MatCardModule],
  templateUrl: './projects-page.html',
  styleUrl: './projects-page.css',
})
export class ProjectsPage implements OnInit {
  private readonly projectsService = inject(ProjectsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly projects = signal<Project[]>([]);
  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.error.set(null);

    this.projectsService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef)) // stop listening if the user leaves mid-request
      .subscribe({
        next: (projects) => {
          this.projects.set(projects);
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.state.set('error');
        },
      });
  }
}
