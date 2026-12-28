import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TicketDto } from './api';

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
        @if (t.submittedDate) { <p>Submitted {{ t.submittedDate | date: 'medium' }}</p> }
        @for (c of t.comments ?? []; track c.id) {
          <p class="comment">{{ c.author.userName }}: {{ c.text }}</p>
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
}
