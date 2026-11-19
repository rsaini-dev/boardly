import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthUser } from '../../../auth.model';
import { AuthService } from '../../../services/auth.service';
import { CommentsService } from '../../../services/comments.service';
import { IssueComment } from '../../../../models/issue.model';
import { Comments } from './comments';

const existingComment: IssueComment = {
  id: 'comment-1',
  body: 'Existing comment',
  author: { id: 'author-1', name: 'Taylor Morgan' },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('Comments', () => {
  let fixture: ComponentFixture<Comments>;
  let component: Comments;
  let createRequests: Array<{ projectId: string; issueNumber: number; body: string }>;
  let updateRequests: Array<{
    projectId: string;
    issueNumber: number;
    commentId: string;
    body: string;
  }>;
  let removeRequests: Array<{
    projectId: string;
    issueNumber: number;
    commentId: string;
  }>;
  let currentUser: WritableSignal<AuthUser | null>;
  let listedComments: IssueComment[];

  beforeEach(async () => {
    createRequests = [];
    updateRequests = [];
    removeRequests = [];
    listedComments = [existingComment];
    currentUser = signal({
      id: 'current-user',
      name: 'Alex Rivera',
      email: 'alex@example.com',
    });
    await TestBed.configureTestingModule({
      imports: [Comments],
      providers: [
        {
          provide: AuthService,
          useValue: {
            user: currentUser,
          },
        },
        {
          provide: CommentsService,
          useValue: {
            list: () => of(listedComments),
            create: (projectId: string, issueNumber: number, body: string) => {
              createRequests.push({ projectId, issueNumber, body });
              return of({
                id: 'comment-2',
                body,
                author: { id: 'current-user', name: 'Alex Rivera' },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            },
            update: (
              projectId: string,
              issueNumber: number,
              commentId: string,
              body: string,
            ) => {
              updateRequests.push({ projectId, issueNumber, commentId, body });
              return of({
                ...existingComment,
                body,
                updatedAt: new Date().toISOString(),
              });
            },
            remove: (
              projectId: string,
              issueNumber: number,
              commentId: string,
            ) => {
              removeRequests.push({ projectId, issueNumber, commentId });
              return of(undefined);
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Comments);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('projectId', 'project-1');
    fixture.componentRef.setInput('issueNumber', 14);
    fixture.componentRef.setInput('canComment', true);
    fixture.detectChanges();
  });

  it('shows the comment composer with the current user initials', () => {
    expect(fixture.nativeElement.textContent).toContain('AR');
    expect(fixture.nativeElement.querySelector('textarea')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.composer-actions')).toBeNull();
  });

  it('shows actions only after the composer is active and contains non-whitespace content', () => {
    component.bodyControl.setValue('   ');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.composer-actions')).toBeNull();

    component.composerActive.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.composer-actions')).toBeNull();

    component.bodyControl.setValue('A comment');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.composer-actions')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.cancel-button')).not.toBeNull();
  });

  it('cancel resets the comment form and hides the actions', () => {
    component.bodyControl.setValue('Draft comment');
    component.composerActive.set(true);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.cancel-button').click();
    fixture.detectChanges();

    expect(component.commentForm.value).toEqual({ body: '' });
    expect(component.commentForm.pristine).toBe(true);
    expect(component.commentForm.untouched).toBe(true);
    expect(component.composerActive()).toBe(false);
    expect(fixture.nativeElement.querySelector('.composer-actions')).toBeNull();
  });

  it('shows each comment avatar, author, relative time, and body vertically', () => {
    fixture.detectChanges();

    const comment: HTMLElement = fixture.nativeElement.querySelector('.comment');
    expect(comment.querySelector('.avatar')?.textContent?.trim()).toBe('TM');
    expect(comment.querySelector('.comment-author')?.textContent).toBe(
      'Taylor Morgan',
    );
    expect(comment.querySelector('.comment-time')?.textContent).toContain(
      'just now',
    );
    expect(comment.querySelector('.comment-body')?.textContent).toBe(
      'Existing comment',
    );
  });

  it('orders loaded comments newest first', () => {
    const olderComment: IssueComment = {
      ...existingComment,
      id: 'comment-older',
      createdAt: '2026-01-01T10:00:00.000Z',
    };
    const newerComment: IssueComment = {
      ...existingComment,
      id: 'comment-newer',
      createdAt: '2026-01-02T10:00:00.000Z',
    };
    listedComments = [olderComment, newerComment];

    component.loadComments();

    expect(component.comments().map((comment) => comment.id)).toEqual([
      newerComment.id,
      olderComment.id,
    ]);
  });

  it('shows the like placeholder to members but only shows edit/delete to an author', () => {
    const comment: HTMLElement = fixture.nativeElement.querySelector('.comment');
    expect(comment.querySelector('.like-action')).not.toBeNull();
    expect(comment.querySelector('[aria-label="Edit comment"]')).toBeNull();
    expect(comment.querySelector('.comment-more')).toBeNull();
  });

  it('lets the author edit and save their comment', () => {
    currentUser.set({
      id: existingComment.author.id,
      name: existingComment.author.name,
      email: 'taylor@example.com',
    });
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[aria-label="Edit comment"]').click();
    fixture.detectChanges();
    expect(component.editingCommentId()).toBe(existingComment.id);

    component.editControl.setValue('Edited comment');
    const submitEvent = new Event('submit', {
      bubbles: true,
      cancelable: true,
    });
    const notCanceled = fixture.nativeElement
      .querySelector('.comment-edit-form')
      .dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(notCanceled).toBe(false);
    expect(updateRequests).toEqual([
      {
        projectId: 'project-1',
        issueNumber: 14,
        commentId: existingComment.id,
        body: 'Edited comment',
      },
    ]);
    expect(component.comments()[0].body).toBe('Edited comment');
  });

  it('lets an admin delete a comment from the more-actions menu', () => {
    fixture.componentRef.setInput('canDeleteAny', true);
    fixture.detectChanges();

    const menu: HTMLDetailsElement =
      fixture.nativeElement.querySelector('.comment-more');
    expect(menu).not.toBeNull();
    menu.open = true;
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.delete-action').click();

    expect(removeRequests).toEqual([
      {
        projectId: 'project-1',
        issueNumber: 14,
        commentId: existingComment.id,
      },
    ]);
    expect(component.comments()).toHaveLength(0);
  });

  it('creates a comment and places it at the top when newest', () => {
    component.comments.set([
      { ...existingComment, createdAt: '2020-01-01T00:00:00.000Z' },
    ]);
    component.bodyControl.setValue('  New comment  ');
    component.createComment();
    fixture.detectChanges();

    expect(createRequests).toEqual([
      { projectId: 'project-1', issueNumber: 14, body: 'New comment' },
    ]);
    expect(component.comments()).toHaveLength(2);
    expect(component.comments()[0].id).toBe('comment-2');
    expect(fixture.nativeElement.textContent).toContain('New comment');
  });

  it('handles the composer form submission without a native page reload', () => {
    component.bodyControl.setValue('Submitted from the form');
    fixture.detectChanges();

    const submitEvent = new Event('submit', {
      bubbles: true,
      cancelable: true,
    });
    const notCanceled = fixture.nativeElement
      .querySelector('.comment-composer')
      .dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(notCanceled).toBe(false);
    expect(createRequests).toEqual([
      {
        projectId: 'project-1',
        issueNumber: 14,
        body: 'Submitted from the form',
      },
    ]);
  });

  it('hides the composer for users who cannot comment', () => {
    fixture.componentRef.setInput('canComment', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.comment-composer')).toBeNull();
  });
});
