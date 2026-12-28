import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Role, Session } from './session';

/** Home page. The sign-in form is the TEMPORARY test identity (see session.ts), not a real login. */
@Component({
  selector: 'app-home',
  imports: [FormsModule],
  template: `
    <h1>Master Antique Repair</h1>
    @if (!session.user()) {
      <p>Development sign-in (temporary, replaced by Cognito): enter a user id and role.</p>
      <form (ngSubmit)="signIn()">
        <label>User id <input name="id" type="number" [(ngModel)]="id" required></label>
        <label>Role
          <select name="role" [(ngModel)]="role">
            <option>CUSTOMER</option><option>EMPLOYEE</option><option>MANAGER</option>
          </select>
        </label>
        <button type="submit">Sign in</button>
      </form>
    } @else {
      <p>Signed in as a {{ session.role() }}.</p>
    }
  `,
})
export class Home {
  session = inject(Session);
  private router = inject(Router);
  id: number | null = null;
  role: Role = 'CUSTOMER';
  signIn() {
    this.session.signIn(Number(this.id), this.role);
    // Legacy redirects after login by role (RULE-009).
    this.router.navigateByUrl(this.role === 'EMPLOYEE' ? '/EmployeeView' : this.role === 'MANAGER' ? '/ManagerView' : '/CustomerView');
  }
}
