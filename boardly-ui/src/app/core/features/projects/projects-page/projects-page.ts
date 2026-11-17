import { Component, inject } from '@angular/core';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-projects-page',
  template: `
    <header class="topbar">
      <strong>Boardly</strong>
      <span>
        {{ auth.user()?.name }}
        <button type="button" (click)="auth.logout()">Log out</button>
      </span>
    </header>
    <main class="page"><p>Projects will show up here tomorrow.</p></main>
  `,
})
export class ProjectsPageComponent {
  protected readonly auth = inject(AuthService);
}