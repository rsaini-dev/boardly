import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { IssueComment } from '../../models/issue.model';
import { CommentsService } from './comments.service';

describe('CommentsService', () => {
  let service: CommentsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CommentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('lists comments for an issue', () => {
    const comments: IssueComment[] = [];

    service.list('project-id', 12).subscribe((result) => {
      expect(result).toEqual(comments);
    });

    const request = http.expectOne(
      `${environment.apiUrl}/projects/project-id/issues/12/comments`,
    );
    expect(request.request.method).toBe('GET');
    request.flush(comments);
  });

  it('creates a comment with the body', () => {
    const comment: IssueComment = {
      id: 'comment-id',
      body: 'A new comment',
      author: { id: 'user-id', name: 'Sam Lee' },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    service.create('project-id', 12, comment.body).subscribe((result) => {
      expect(result).toEqual(comment);
    });

    const request = http.expectOne(
      `${environment.apiUrl}/projects/project-id/issues/12/comments`,
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ body: 'A new comment' });
    request.flush(comment);
  });

  it('updates a comment by its id', () => {
    const comment: IssueComment = {
      id: 'comment-id',
      body: 'Updated comment',
      author: { id: 'user-id', name: 'Sam Lee' },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };

    service
      .update('project-id', 12, 'comment-id', comment.body)
      .subscribe((result) => expect(result).toEqual(comment));

    const request = http.expectOne(
      `${environment.apiUrl}/projects/project-id/issues/12/comments/comment-id`,
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ body: 'Updated comment' });
    request.flush(comment);
  });

  it('removes a comment by its id', () => {
    service.remove('project-id', 12, 'comment-id').subscribe();

    const request = http.expectOne(
      `${environment.apiUrl}/projects/project-id/issues/12/comments/comment-id`,
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
  });
});
