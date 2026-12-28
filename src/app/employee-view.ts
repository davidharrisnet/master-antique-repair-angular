import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, TicketDto, errorText } from './api';
import { TicketList } from './tickets';

@Component({
  selector: 'app-employee-view',
  imports: [FormsModule, TicketList],
  template: `
    <h1>Work queue</h1>
    <h2>Unassigned</h2>
    <app-ticket-list [tickets]="unassigned()" empty="No unassigned tickets." action="Assign to Me" (act)="take($event)" />
    <h2>My tickets</h2>
    <app-ticket-list [tickets]="mine()" empty="You haven't picked up any tickets yet." action="Add Comment" (act)="open($event, 'comment')" />
    @for (t of inProgress(); track t.id) {
      <button type="button" (click)="open(t, 'complete')">Mark Complete (ticket {{ t.id }})</button>
    }
    @if (target(); as t) {
      <form (ngSubmit)="submit()">
        <h2>{{ mode() === 'complete' ? 'Complete' : 'Comment on' }} ticket {{ t.id }}</h2>
        <textarea name="text" [(ngModel)]="text"></textarea>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button type="submit">{{ mode() === 'complete' ? 'Mark Complete' : 'Post Comment' }}</button>
        <button type="button" (click)="target.set(null)">Cancel</button>
      </form>
    }
  `,
})
export class EmployeeView {
  private api = inject(Api);
  unassigned = signal<TicketDto[]>([]);
  mine = signal<TicketDto[]>([]);
  target = signal<TicketDto | null>(null);
  mode = signal<'complete' | 'comment'>('comment');
  error = signal('');
  text = '';
  constructor() { this.load(); }
  inProgress() { return this.mine().filter(t => t.state === 'INPROGRESS'); }
  load() {
    this.api.unassigned().subscribe(t => this.unassigned.set(t));
    this.api.assignedToMe().subscribe(t => this.mine.set(t));
  }
  take(t: TicketDto) { this.api.take(t.id).subscribe({ next: () => this.load(), error: e => this.error.set(errorText(e)) }); }
  open(t: TicketDto, m: 'complete' | 'comment') { this.target.set(t); this.mode.set(m); this.error.set(''); this.text = ''; }
  submit() {
    const t = this.target(); if (!t) return;
    const done = { next: () => { this.target.set(null); this.load(); }, error: (e: unknown) => this.error.set(errorText(e)) };
    if (this.mode() === 'complete') this.api.complete(t.id, this.text).subscribe(done);
    else this.api.comment(t.id, this.text).subscribe(done);
  }
}
