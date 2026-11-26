import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProjectMember, ProjectMemberSummary } from '../../models/member.model';
import type { ProjectRole } from '../../models/project.model';

@Injectable({ providedIn: 'root' })
export class MemberService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/projects`;

  list(projectId: string): Observable<ProjectMember[]> {
    return this.http.get<ProjectMember[]>(`${this.baseUrl}/${projectId}/members`);
  }

  summary(projectId: string): Observable<ProjectMemberSummary> {
    return this.http.get<ProjectMemberSummary>(`${this.baseUrl}/${projectId}/members/summary`);
  }

  add(projectId: string, body: { email: string; role: ProjectRole }): Observable<ProjectMember> {
    return this.http.post<ProjectMember>(`${this.baseUrl}/${projectId}/members`, body);
  }

  updateRole(
    projectId: string,
    userId: string,
    role: ProjectRole,
  ): Observable<{ userId: string; role: ProjectRole }> {
    return this.http.patch<{ userId: string; role: ProjectRole }>(
      `${this.baseUrl}/${projectId}/members/${userId}`,
      { role },
    );
  }

  remove(projectId: string, userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${projectId}/members/${userId}`);
  }
}
