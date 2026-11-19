import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { IssueComment } from '../../models/issue.model';

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private readonly http = inject(HttpClient);

  private issueCommentsUrl(projectId: string, issueNumber: number): string {
    return `${environment.apiUrl}/projects/${encodeURIComponent(projectId)}/issues/${issueNumber}/comments`;
  }

  list(projectId: string, issueNumber: number): Observable<IssueComment[]> {
    return this.http.get<IssueComment[]>(
      this.issueCommentsUrl(projectId, issueNumber),
    );
  }

  create(
    projectId: string,
    issueNumber: number,
    body: string,
  ): Observable<IssueComment> {
    return this.http.post<IssueComment>(
      this.issueCommentsUrl(projectId, issueNumber),
      { body },
    );
  }

  update(
    projectId: string,
    issueNumber: number,
    commentId: string,
    body: string,
  ): Observable<IssueComment> {
    return this.http.patch<IssueComment>(
      `${this.issueCommentsUrl(projectId, issueNumber)}/${encodeURIComponent(commentId)}`,
      { body },
    );
  }

  remove(
    projectId: string,
    issueNumber: number,
    commentId: string,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.issueCommentsUrl(projectId, issueNumber)}/${encodeURIComponent(commentId)}`,
    );
  }
}
