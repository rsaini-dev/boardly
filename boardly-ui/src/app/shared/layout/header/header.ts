import { Component, DestroyRef, ElementRef, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EMPTY, Observable, Subject, catchError, forkJoin, map, of, switchMap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Issue, Page } from '../../../models/issue.model';
import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/services/auth.service';
import { IssuesService } from '../../../core/services/issue.service';
import { ProjectsService } from '../../../core/services/project.service';
import { UserMenu } from '../user-menu/user-menu';

interface IssueSearchResult {
  projectId: string;
  projectName: string;
  projectKey: string;
  issue: Pick<Issue, 'id' | 'key' | 'title'>;
}

@Component({
  imports: [RouterLink, UserMenu],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header {
  protected readonly auth = inject(AuthService);
  private readonly projectsService = inject(ProjectsService);
  private readonly issuesService = inject(IssuesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly searchChanges = new Subject<string>();

  protected readonly searchText = signal('');
  protected readonly searchOpen = signal(false);
  protected readonly searchState = signal<'idle' | 'loading' | 'results' | 'empty' | 'error'>(
    'idle',
  );
  protected readonly searchResults = signal<IssueSearchResult[]>([]);
  protected readonly searchError = signal<string | null>(null);

  constructor() {
    this.searchChanges
      .pipe(
        switchMap((term) => {
          const query = term.trim();
          if (query.length < 2) {
            this.searchState.set('idle');
            return EMPTY;
          }

          return timer(400).pipe(
            switchMap(() => this.searchAcrossProjects(query)),
            catchError((err: unknown) => {
              this.searchError.set(apiErrorMessage(err));
              this.searchState.set('error');
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.searchResults.set(results);
        this.searchState.set(results.length ? 'results' : 'empty');
      });
  }

  protected onSearchInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    this.searchText.set(target.value);
    this.searchResults.set([]);
    this.searchError.set(null);
    this.searchOpen.set(target.value.trim().length >= 2);
    this.searchState.set(target.value.trim().length >= 2 ? 'loading' : 'idle');
    this.searchChanges.next(target.value);
  }

  protected onSearchFocus(): void {
    this.searchOpen.set(this.searchText().trim().length >= 2);
  }

  protected clearSearch(): void {
    this.searchText.set('');
    this.searchOpen.set(false);
    this.searchState.set('idle');
    this.searchResults.set([]);
    this.searchError.set(null);
    this.searchChanges.next('');
  }

  @HostListener('document:click', ['$event'])
  protected closeSearchOnOutsideClick(event: MouseEvent): void {
    const searchField = this.elementRef.nativeElement.querySelector('.search-field');
    if (event.target instanceof Node && !searchField?.contains(event.target)) {
      this.searchOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected closeSearchOnEscape(): void {
    this.searchOpen.set(false);
  }

  private searchAcrossProjects(query: string): Observable<IssueSearchResult[]> {
    return this.projectsService.list().pipe(
      switchMap((projects) => {
        if (projects.length === 0) return of<IssueSearchResult[]>([]);
        return forkJoin(
          projects.map((project) =>
            this.issuesService.search(project.id, query).pipe(
              map((page: Page<Issue>) =>
                page.items.map((issue) => ({
                  projectId: project.id,
                  projectName: project.name,
                  projectKey: project.key,
                  issue: {
                    id: issue.id,
                    key: issue.key,
                    title: issue.title,
                  },
                })),
              ),
            ),
          ),
        ).pipe(map((groups) => groups.flat().slice(0, 10)));
      }),
    );
  }
}
