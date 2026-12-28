import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, TicketDto, errorText } from './api';
import { TicketList } from './tickets';

@Component({
  selector: 'app-customer-view',
  imports: [FormsModule, TicketList],
  template: `
    <h1>My repairs</h1>
    <app-ticket-list [tickets]="tickets()" empty="You haven't submitted any repair requests yet." action="Add Comment" (act)="open($event)" />
    @if (target(); as t) {
      <form (ngSubmit)="post()">
        <h2>Comment on ticket {{ t.id }}</h2>
        <textarea name="text" [(ngModel)]="text"></textarea>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button type="submit">Post Comment</button>
        <button type="button" (click)="target.set(null)">Cancel</button>
      </form>
    }
  `,
})
export class CustomerView {
  private api = inject(Api);
  tickets = signal<TicketDto[]>([]);
  target = signal<TicketDto | null>(null);
  error = signal('');
  text = '';
  constructor() { this.load(); }
  load() { this.api.myTickets().subscribe(t => this.tickets.set(t)); }
  open(t: TicketDto) { this.target.set(t); this.error.set(''); this.text = ''; }
  post() {
    const t = this.target(); if (!t) return;
    this.api.comment(t.id, this.text).subscribe({
      next: () => { this.target.set(null); this.load(); },
      // The server's legacy message is shown inside the open form (legacy hid it in a closed modal: LD-06).
      error: e => this.error.set(errorText(e)),
    });
  }
}
