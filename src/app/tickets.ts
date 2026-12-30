import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TicketDto } from './api';

/** The pages' date format (.NET "g", en-US): 12/13/2026 9:05 AM. */
export const G = 'M/d/yyyy h:mm a';

/** Shared ticket table. User text is rendered by Angular's interpolation (escaped); never innerHTML. */
@Component({
  selector: 'app-ticket-list',
  imports: [DatePipe],
  template: `
    @if (tickets().length === 0) { <p>{{ empty() }}</p> }
    @for (t of tickets(); track t.id) {
      <section class="ticket">
        <h3>Ticket {{ t.id }} <small>{{ t.state }}</small></h3>
        <p>{{ t.description }}</p>
        <p>
          @if (t.customer) { Customer: {{ t.customer.userName }}@if (t.customer.deleted) { (Deleted) } }
          Assigned to: @if (t.assignee) { {{ t.assignee.userName }}@if (t.assignee.deleted) { (Deleted) } } @else { (unassigned) }
        </p>
        @if (t.submittedDate) { <p>Submitted {{ t.submittedDate | date: g }}</p> }
        @if (t.assignedDate) { <p>Assigned {{ t.assignedDate | date: g }}</p> }
        @if (t.completedDate) { <p>Completed {{ t.completedDate | date: g }}</p> }
        @for (kind of kinds; track kind.role) {
          @if (commentsBy(t, kind.role); as list) {
            @if (list.length) { <h4>{{ kind.heading }}</h4> }
            @for (c of list; track c.id) {
              <p class="comment">{{ c.author.userName }}: {{ c.text }} <small>({{ c.createdAt | date: g }})</small></p>
            }
          }
        }
        <ng-content />
        @if (action()) { <button type="button" (click)="act.emit(t)">{{ action() }}</button> }
      </section>
    }
  `,
})
export class TicketList {
  tickets = input.required<TicketDto[]>();
  empty = input('');
  action = input('');
  act = output<TicketDto>();
  g = G;
  kinds = [{ role: 'EMPLOYEE', heading: 'Employee Comments' }, { role: 'CUSTOMER', heading: 'Customer Comments' }];
  commentsBy(t: TicketDto, role: string) { return (t.comments ?? []).filter(c => c.author.role === role); }
}
