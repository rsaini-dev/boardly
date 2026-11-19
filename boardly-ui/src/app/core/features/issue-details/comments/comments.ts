import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize, Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { CommentsService } from '../../../services/comments.service';
import { IssueComment } from '../../../../models/issue.model';
import { apiErrorMessage } from '../../../api-error';

function newestFirst(comments: IssueComment[]): IssueComment[] {
  return [...comments].sort((a, b) => {
    const aCreatedAt = Date.parse(a.createdAt);
    const bCreatedAt = Date.parse(b.createdAt);
    if (Number.isNaN(aCreatedAt)) return Number.isNaN(bCreatedAt) ? 0 : 1;
    if (Number.isNaN(bCreatedAt)) return -1;
    return bCreatedAt - aCreatedAt;
  });
}

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-comments',
  styleUrl: './comments.css',
  templateUrl: './comments.html',
})
export class Comments {
  readonly projectId = input.required<string>();
  readonly issueNumber = input.required<number>();
  readonly canComment = input(false);
  readonly canDeleteAny = input(false);

  private readonly auth = inject(AuthService);
  private readonly commentsService = inject(CommentsService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSubscription?: Subscription;

  readonly comments = signal<IssueComment[]>([]);
  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly error = signal<string | null>(null);
  readonly createError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly savingEdit = signal(false);
  readonly editingCommentId = signal<string | null>(null);
  readonly composerActive = signal(false);
  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);
  readonly currentUserName = computed(() => this.auth.user()?.name ?? '');
  readonly currentUserInitials = computed(() =>
    this.initials(this.currentUserName()),
  );
  readonly bodyControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(5000)],
  });
  readonly commentDraft = toSignal(this.bodyControl.valueChanges, {
    initialValue: this.bodyControl.value,
  });
  readonly editControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(5000)],
  });
  readonly commentForm = new FormGroup({ body: this.bodyControl });
  readonly editForm = new FormGroup({ body: this.editControl });

  ngOnChanges(): void {
    this.loadComments();
  }

  loadComments(): void {
    this.loadSubscription?.unsubscribe();
    this.state.set('loading');
    this.error.set(null);
    this.loadSubscription = this.commentsService
      .list(this.projectId(), this.issueNumber())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (comments) => {
          this.comments.set(newestFirst(comments));
          this.state.set('ready');
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.state.set('error');
        },
      });
  }

  createComment(): void {
    if (!this.canComment() || this.submitting()) return;

    const body = this.bodyControl.value.trim();
    if (!body || body.length > 5000) {
      this.bodyControl.markAsTouched();
      this.bodyControl.setErrors({
        ...(body.length > 5000 ? { maxlength: true } : {}),
        ...(!body ? { required: true } : {}),
      });
      return;
    }

    this.submitting.set(true);
    this.createError.set(null);
    this.commentsService
      .create(this.projectId(), this.issueNumber(), body)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (comment) => {
          this.comments.update((comments) =>
            newestFirst([...comments, comment]),
          );
          this.bodyControl.reset('');
          this.bodyControl.markAsPristine();
          this.bodyControl.markAsUntouched();
          this.composerActive.set(false);
        },
        error: (err: unknown) => this.createError.set(apiErrorMessage(err)),
      });
  }

  cancelComment(): void {
    this.commentForm.reset({ body: '' });
    this.commentForm.markAsPristine();
    this.commentForm.markAsUntouched();
    this.composerActive.set(false);
    this.createError.set(null);
  }

  canEditComment(comment: IssueComment): boolean {
    return comment.author.id === this.currentUserId();
  }

  canDeleteComment(comment: IssueComment): boolean {
    return this.canEditComment(comment) || this.canDeleteAny();
  }

  startEditComment(comment: IssueComment): void {
    if (!this.canEditComment(comment)) return;
    this.editControl.setValue(comment.body);
    this.editControl.markAsPristine();
    this.editControl.markAsUntouched();
    this.editingCommentId.set(comment.id);
    this.actionError.set(null);
  }

  cancelEditComment(): void {
    this.editControl.reset('');
    this.editControl.markAsPristine();
    this.editControl.markAsUntouched();
    this.editingCommentId.set(null);
    this.actionError.set(null);
  }

  saveEditComment(comment: IssueComment): void {
    if (
      !this.canEditComment(comment) ||
      this.savingEdit() ||
      this.editControl.invalid
    ) {
      this.editControl.markAsTouched();
      return;
    }

    const body = this.editControl.value.trim();
    if (!body) {
      this.editControl.setErrors({ required: true });
      this.editControl.markAsTouched();
      return;
    }

    this.savingEdit.set(true);
    this.actionError.set(null);
    this.commentsService
      .update(this.projectId(), this.issueNumber(), comment.id, body)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingEdit.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.comments.update((comments) =>
            comments.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.cancelEditComment();
        },
        error: (err: unknown) => this.actionError.set(apiErrorMessage(err)),
      });
  }

  deleteComment(comment: IssueComment): void {
    if (!this.canDeleteComment(comment)) return;

    this.actionError.set(null);
    this.commentsService
      .remove(this.projectId(), this.issueNumber(), comment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.comments.update((comments) =>
            comments.filter((item) => item.id !== comment.id),
          );
          if (this.editingCommentId() === comment.id) {
            this.cancelEditComment();
          }
        },
        error: (err: unknown) => this.actionError.set(apiErrorMessage(err)),
      });
  }

  initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  }

  relativeTime(value: string): string {
    const timestamp = Date.parse(value);
    if (Number.isNaN(timestamp)) return 'Unknown time';

    const seconds = Math.round((timestamp - Date.now()) / 1000);
    const absoluteSeconds = Math.abs(seconds);
    if (absoluteSeconds < 45) return 'just now';

    const units: ReadonlyArray<{
      unit: Intl.RelativeTimeFormatUnit;
      seconds: number;
    }> = [
      { unit: 'year', seconds: 31_536_000 },
      { unit: 'month', seconds: 2_592_000 },
      { unit: 'week', seconds: 604_800 },
      { unit: 'day', seconds: 86_400 },
      { unit: 'hour', seconds: 3_600 },
      { unit: 'minute', seconds: 60 },
    ];
    const { unit, seconds: unitSeconds } =
      units.find((candidate) => absoluteSeconds >= candidate.seconds) ?? units[5];
    return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(
      Math.round(seconds / unitSeconds),
      unit,
    );
  }
}
