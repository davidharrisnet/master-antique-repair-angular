import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Api, AuditPage, CommentSearchResult, Metrics, Person, TicketDto, UserRef, errorText } from './api';
import { G, TicketList } from './tickets';

/**
 * Manager tools: ticket, customer and employee lookup, comment search, audit log, metrics.
 * Adding, editing and deleting accounts is not here yet (needs the security stage; see the spring repo's docs/DECISIONS.md).
 */
@Component({
  selector: 'app-manager-view',
  imports: [FormsModule, DatePipe, DecimalPipe, TicketList],
  template: `
    <h1>Manage</h1>
    <nav class="tabs">
      @for (t of tabs; track t) { <button type="button" [attr.aria-pressed]="tab() === t" (click)="show(t)">{{ t }}</button> }
    </nav>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (person(); as p) { <h2>{{ p.userName }}</h2><p>Created {{ p.createdAt | date: g }}</p> }

    @switch (tab()) {
      @case ('Tickets') {
        <label>Ticket id <input name="tid" [(ngModel)]="ticketId"></label>
        <button type="button" (click)="findTicket()">Find</button>
        @if (ticket()) { <app-ticket-list [tickets]="[ticket()!]" /> }
      }
      @case ('Unassigned') {
        <app-ticket-list [tickets]="unassigned()" empty="No unassigned tickets right now." />
      }
      @case ('Customers') {
        <ul>@for (c of customers(); track c.id) { <li><button type="button" (click)="viewCustomer(c)">{{ c.userName }}</button>@if (c.deleted) { (Deleted) }</li> }</ul>
        <app-ticket-list [tickets]="personTickets()" empty="No tickets." />
      }
      @case ('Employees') {
        <ul>@for (e of employees(); track e.id) { <li><button type="button" (click)="viewEmployee(e)">{{ e.userName }}</button>@if (e.deleted) { (Deleted) }</li> }</ul>
        <app-ticket-list [tickets]="personTickets()" empty="No tickets assigned." />
      }
      @case ('Comment search') {
        <label>Text <input name="q" [(ngModel)]="q"></label>
        <button type="button" (click)="search()">Search</button>
        @for (r of results(); track $index) { <p>{{ r.type }} on ticket {{ r.ticketId }} by {{ r.authorName }}: {{ r.text }} <small>({{ r.posted | date: g }})</small></p> }
      }
      @case ('Audit log') {
        <label>Entity id <input name="eid" [(ngModel)]="entityId"></label>
        <button type="button" (click)="loadAudit(1)">Filter</button>
        <button type="button" (click)="entityId = ''; loadAudit(1)">Clear</button>
        <select name="size" [(ngModel)]="size" (ngModelChange)="loadAudit(1)"><option [ngValue]="10">10</option><option [ngValue]="20">20</option></select>
        @if (audit(); as a) {
          @if (a.items.length === 0) { <p>No audit entries.</p> }
          <table>
            @for (r of a.items; track r.id) {
              <tr><td>{{ r.timestamp | date: g }}</td><td>{{ r.user.userName }}</td><td>{{ r.action }}</td><td>{{ r.entityType }} {{ r.entityId }}</td>
                  <td>@if (r.ticketId !== null) { <button type="button" (click)="openTicket(r.ticketId)">View</button> }</td></tr>
            }
          </table>
          <button type="button" [disabled]="a.page <= 1" (click)="loadAudit(a.page - 1)">Previous</button>
          Page {{ a.page }} of {{ a.pageCount }}
          <button type="button" [disabled]="a.page >= a.pageCount" (click)="loadAudit(a.page + 1)">Next</button>
        }
      }
      @case ('Metrics') {
        @if (metrics(); as m) {
          @if (!m.hasData) { <p>No completed tickets yet.</p> } @else {
            <p>Closed in period: {{ m.periodTotal }} (average {{ m.averagePerDay | number: '1.0-2' }} per day), created: {{ m.createdInPeriod }}</p>
            <p>Busiest: {{ m.busiestEmployeeLabel }} ({{ m.busiestEmployeeTotal }}). Quiet days: {{ m.quietDays }}. Comments: {{ m.totalComments }}.</p>
            <table>@for (s of m.employeeSeries; track s.label) { <tr><td>{{ s.label }}</td><td>{{ s.total }}</td></tr> }</table>
          }
        }
      }
    }
  `,
})
export class ManagerView {
  private api = inject(Api);
  g = G;
  tabs = ['Tickets', 'Unassigned', 'Customers', 'Employees', 'Comment search', 'Audit log', 'Metrics'];
  tab = signal('Tickets');
  error = signal('');
  ticketId = ''; ticket = signal<TicketDto | null>(null);
  customers = signal<UserRef[]>([]); employees = signal<UserRef[]>([]); personTickets = signal<TicketDto[]>([]);
  person = signal<Person | null>(null); unassigned = signal<TicketDto[]>([]);
  q = ''; results = signal<CommentSearchResult[]>([]);
  entityId = ''; size = 10; audit = signal<AuditPage | null>(null);
  metrics = signal<Metrics | null>(null);

  show(t: string) {
    this.tab.set(t); this.error.set(''); this.personTickets.set([]); this.person.set(null);
    // RULE-050. Managers read every ticket; the employee's /unassigned list is not theirs to call.
    if (t === 'Unassigned') this.api.allTickets().subscribe(all => this.unassigned.set(all.filter(x => !x.assignee)));
    if (t === 'Customers') this.api.customers().subscribe(c => this.customers.set(c));
    if (t === 'Employees') this.api.employees().subscribe(e => this.employees.set(e));
    if (t === 'Audit log') this.loadAudit(1);
    if (t === 'Metrics') this.api.metrics().subscribe(m => this.metrics.set(m));
  }
  findTicket() {
    const id = Number(this.ticketId);
    if (!Number.isInteger(id)) { this.error.set('No ticket found with that id.'); this.ticket.set(null); return; }
    this.api.ticket(id).subscribe({ next: t => { this.ticket.set(t); this.error.set(''); }, error: () => { this.ticket.set(null); this.error.set('No ticket found with that id.'); } });
  }
  openTicket(id: number) { this.ticketId = String(id); this.tab.set('Tickets'); this.findTicket(); }
  viewCustomer(c: UserRef) { this.api.customer(c.id).subscribe(p => this.person.set(p)); this.api.customerTickets(c.id).subscribe(t => this.personTickets.set(t)); }
  viewEmployee(e: UserRef) { this.api.employee(e.id).subscribe(p => this.person.set(p)); this.api.employeeTickets(e.id).subscribe(t => this.personTickets.set(t)); }
  search() {
    this.api.searchComments(this.q).subscribe({ next: r => { this.results.set(r); this.error.set(''); }, error: e => { this.results.set([]); this.error.set(errorText(e)); } });
  }
  loadAudit(page: number) { this.api.auditLog(this.entityId, page, this.size).subscribe(a => this.audit.set(a)); }
}
