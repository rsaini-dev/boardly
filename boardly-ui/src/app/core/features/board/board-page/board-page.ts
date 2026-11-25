import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { UpperCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { Subject, debounceTime, finalize, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../../api-error';
import { ProjectsService } from '../../../services/project.service';
import { IssuesService } from '../../../services/issue.service';
import { Project } from '../../../../models/project.model';
import { ProjectMember } from '../../../../models/member.model';
import {
  ISSUE_PRIORITY_LABELS,
  Issue,
  IssueStatus,
} from '../../../../models/issue.model';
import { groupIssuesByStatus, isKnownIssueStatus } from '../board.utils';
import { BOARD_BREADCRUMBS } from '../../../../shared/navigation';
import { MemberService } from '../../../services/member.service';

@Component({
  imports: [
    RouterLink,
    UpperCasePipe,
    MatCardModule,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
  ],
  selector: 'app-board-page',
  styleUrl: './board-page.css',
  templateUrl: './board-page.html',
})
export class BoardPage {
  private readonly route = inject(ActivatedRoute);
  private readonly projectsService = inject(ProjectsService);
  private readonly issuesService = inject(IssuesService);
  private readonly memberService = inject(MemberService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly issueSearchChanges = new Subject<string>();

  readonly projectId = this.route.snapshot.paramMap.get('projectId')!;
  readonly breadcrumbs = BOARD_BREADCRUMBS;
  readonly priorityLabels = ISSUE_PRIORITY_LABELS;

  readonly project = signal<Project | null>(null);
  readonly issues = signal<Issue[]>([]);
  readonly members = signal<ProjectMember[]>([]);
  readonly total = signal(0);
  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly error = signal<string | null>(null);
  readonly moveError = signal<string | null>(null);
  readonly pendingIds = signal<ReadonlySet<string>>(new Set());
  readonly dragging = signal<Issue | null>(null);
  readonly issueSearchText = signal('');
  readonly debouncedIssueSearch = signal('');

  // The board is DERIVED from one list. Moving a card means changing that issue's
  // status, and the columns recompute. No per-column arrays to keep in sync.
  readonly selectedMemberIds = signal<ReadonlySet<string>>(new Set());
  readonly unassignedSelected = signal(false);
  readonly visibleMembers = computed(() => this.members().slice(0, 7));
  readonly hiddenMemberCount = computed(() =>
    Math.max(0, this.members().length - this.visibleMembers().length),
  );
  readonly filteredIssues = computed(() => {
    const selectedIds = this.selectedMemberIds();
    const includeUnassigned = this.unassignedSelected();
    const hasAssigneeFilter = selectedIds.size > 0 || includeUnassigned;
    const query = this.debouncedIssueSearch().trim().toLocaleLowerCase();

    return this.issues().filter((issue) => {
      const matchesAssignee =
        !hasAssigneeFilter ||
        (issue.assigneeId === null
          ? includeUnassigned
          : selectedIds.has(issue.assigneeId));
      const matchesSearch =
        !query ||
        issue.title.toLocaleLowerCase().includes(query) ||
        issue.key.toLocaleLowerCase().includes(query);
      return matchesAssignee && matchesSearch;
    });
  });
  readonly columns = computed(() => groupIssuesByStatus(this.filteredIssues()));
  readonly memberNames = computed(
    () => new Map(this.members().map((member) => [member.userId, member.name])),
  );
  readonly canMove = computed(() => this.project()?.role !== 'viewer');

  ngOnInit(): void {
    this.issueSearchChanges
      .pipe(debounceTime(250), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => this.debouncedIssueSearch.set(query));
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.error.set(null);

    forkJoin({
      project: this.projectsService.getProjectIssueById(this.projectId),
      page: this.issuesService.list(this.projectId),
      members: this.memberService.list(this.projectId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ project, page, members }) => {
          this.project.set(project);
          this.issues.set(page.items);
          this.members.set(members);
          this.total.set(page.meta.total);
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.state.set('error');
        },
      });
  }

  canMoveTo(issue: Issue, status: string): boolean {
    return (
      issue.status === status ||
      (isKnownIssueStatus(status) && issue.allowedStatuses.includes(status))
    );
  }

  assigneeName(issue: Issue): string {
    if (issue.assigneeId === null) return 'Unassigned';
    return this.memberNames().get(issue.assigneeId) ?? 'Unknown assignee';
  }

  memberInitials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  }

  toggleMemberFilter(userId: string): void {
    this.selectedMemberIds.update((selectedIds) => {
      const updatedIds = new Set(selectedIds);
      if (updatedIds.has(userId)) updatedIds.delete(userId);
      else updatedIds.add(userId);
      return updatedIds;
    });
  }

  searchIssues(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    this.issueSearchText.set(target.value);
    this.issueSearchChanges.next(target.value);
  }

  toggleUnassignedFilter(): void {
    this.unassignedSelected.update((selected) => !selected);
  }

  @HostListener('document:click', ['$event'])
  closeMemberListOnOutsideClick(event: MouseEvent): void {
    const memberMore = this.elementRef.nativeElement.querySelector<HTMLDetailsElement>(
      '.member-more',
    );
    if (
      !memberMore?.open ||
      (event.target instanceof Node && memberMore.contains(event.target))
    ) {
      return;
    }

    memberMore.open = false;
  }

  isBlocked(status: string): boolean {
    const issue = this.dragging();
    return issue !== null && !this.canMoveTo(issue, status);
  }

  // An arrow function, so CDK can call it without losing `this`
  readonly canEnter = (drag: CdkDrag<Issue>, drop: CdkDropList<string>): boolean =>
    this.canMoveTo(drag.data, drop.data);

  onDrop(event: CdkDragDrop<string, string, Issue>): void {
    const issue = event.item.data;
    const target = event.container.data;
    if (event.previousContainer === event.container || issue.status === target) return;
    if (!isKnownIssueStatus(target)) return;
    this.move(issue, target);
  }

  private move(issue: Issue, target: IssueStatus): void {
    this.moveError.set(null);
    this.setPending(issue.id, true);

    // 1. Optimistic: show the card in its new column right away
    this.replace({ ...issue, status: target, allowedStatuses: [] });

    // 2. Ask the server. 3. Replace with its answer, or roll back
    this.issuesService
      .changeStatus(this.projectId, issue.number, target)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.setPending(issue.id, false)),
      )
      .subscribe({
        next: (updated) => this.replace(updated),
        error: (err: unknown) => {
          this.replace(issue); // rollback to exactly what we had
          this.moveError.set(apiErrorMessage(err));
          if (err instanceof HttpErrorResponse && err.status === 409) {
            this.load();
          }
        },
      });
  }

  private replace(next: Issue): void {
    this.issues.update((list) => list.map((i) => (i.id === next.id ? next : i)));
  }

  private setPending(id: string, pending: boolean): void {
    this.pendingIds.update((set) => {
      const copy = new Set(set);
      if (pending) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  }
}
