import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Session } from './session';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <nav>
      <a routerLink="/">Master Antique Repair</a>
      @switch (session.role()) {
        @case ('CUSTOMER') { <a routerLink="/CustomerView">My repairs</a> <a routerLink="/SubmitRepair">Submit a repair</a> }
        @case ('EMPLOYEE') { <a routerLink="/EmployeeView">Work queue</a> }
        @case ('MANAGER') { <a routerLink="/ManagerView">Manage</a> }
      }
      @if (session.user()) { <button type="button" (click)="logOff()">Log off</button> }
    </nav>
    <main class="body-content"><router-outlet /></main>
  `,
})
export class App {
  session = inject(Session);
  private router = inject(Router);
  logOff() { this.session.signOut(); this.router.navigateByUrl('/'); }
}
