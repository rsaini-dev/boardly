import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Issue, IssueStatus, Page } from '../../models/issue.model';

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

  changeStatus(projectId: string, number: number, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>(`${this.url(projectId)}/${number}/status`, { status });
  }
}