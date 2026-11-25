import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateIssueRequest,
  Issue,
  IssueStatus,
  Page,
  UpdateIssueRequest,
} from '../../models/issue.model';

@Injectable({ providedIn: 'root' })
export class IssuesService {
  private readonly http = inject(HttpClient);

  private url(projectId: string): string {
    return `${environment.apiUrl}/projects/${projectId}/issues`;
  }

  list(projectId: string, limit = 100): Observable<Page<Issue>> {
    const params = new HttpParams().set('limit', limit);
    return this.http.get<Page<Issue>>(this.url(projectId), { params });
  }

  listAssigned(projectId: string, page = 1, limit = 100): Observable<Page<Issue>> {
    const params = new HttpParams().set('assigneeId', 'me').set('page', page).set('limit', limit);
    return this.http.get<Page<Issue>>(this.url(projectId), { params });
  }

  search(projectId: string, query: string, limit = 5): Observable<Page<Issue>> {
    const params = new HttpParams().set('q', query).set('limit', limit);
    return this.http.get<Page<Issue>>(this.url(projectId), { params });
  }

  create(projectId: string, body: CreateIssueRequest): Observable<Issue> {
    return this.http.post<Issue>(this.url(projectId), body);
  }

  changeStatus(projectId: string, number: number, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>(`${this.url(projectId)}/${number}/status`, { status });
  }

  get(projectId: string, ref: string): Observable<Issue> {
    return this.http.get<Issue>(`${this.url(projectId)}/${encodeURIComponent(ref)}`);
  }

  update(projectId: string, number: number, body: UpdateIssueRequest): Observable<Issue> {
    return this.http.patch<Issue>(`${this.url(projectId)}/${number}`, body);
  }

  setLabels(projectId: string, number: number, labelIds: string[]): Observable<Issue> {
    return this.http.put<Issue>(`${this.url(projectId)}/${number}/labels`, { labelIds });
  }

  remove(projectId: string, number: number): Observable<void> {
    return this.http.delete<void>(`${this.url(projectId)}/${number}`);
  }
}
