import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

export interface UserRef { id: number; userName: string; deleted: boolean; role: 'CUSTOMER' | 'EMPLOYEE' | 'MANAGER'; }
export interface Person { id: number; userName: string; deleted: boolean; createdAt: string; }
export interface CommentDto { id: number; author: UserRef; text: string; createdAt: string; }
export interface TicketDto {
  id: number; state: 'SUBMITTED' | 'INPROGRESS' | 'COMPLETED'; description: string;
  customer: UserRef | null; assignee: UserRef | null;
  submittedDate: string | null; assignedDate: string | null; completedDate: string | null;
  comments: CommentDto[] | null;
}
export interface AuditRow {
  id: number; timestamp: string; user: UserRef; action: string; entityType: string; entityId: number; ticketId: number | null;
}
export interface AuditPage { items: AuditRow[]; page: number; size: number; pageCount: number; total: number; }
export interface CommentSearchResult { type: string; text: string; authorName: string; posted: string; ticketId: number; }
export interface NamedCount { label: string; count: number; }
export interface Metrics {
  hasData: boolean; days: string[]; periodTotal: number; averagePerDay: number; createdInPeriod: number;
  closedCreatedRatio: number | null; mostProductiveDay: string; mostProductiveDayCount: number; quietDays: number;
  busiestEmployeeLabel: string | null; busiestEmployeeTotal: number; totalComments: number;
  employeeSeries: { label: string; data: number[]; total: number }[];
  customerCommentCounts: NamedCount[]; employeeCommentCounts: NamedCount[];
}

/** One method per endpoint in docs/REST-ENDPOINT-MAP.md (spring repo). Same-origin /api, no tokens handled here. */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  myTickets() { return this.http.get<TicketDto[]>('/api/tickets/mine'); }
  submitRepair(description: string) { return this.http.post<TicketDto>('/api/tickets', { description }); }
  unassigned() { return this.http.get<TicketDto[]>('/api/tickets/unassigned'); }
  assignedToMe() { return this.http.get<TicketDto[]>('/api/tickets/assigned-to-me'); }
  take(id: number) { return this.http.post<void>(`/api/tickets/${id}/take`, {}); }
  complete(id: number, comment: string) { return this.http.post<void>(`/api/tickets/${id}/complete`, { comment }); }
  comment(id: number, text: string) { return this.http.post<CommentDto>(`/api/tickets/${id}/comments`, { text }); }

  allTickets() { return this.http.get<TicketDto[]>('/api/tickets'); }
  ticket(id: number) { return this.http.get<TicketDto>(`/api/tickets/${id}`); }
  employees() { return this.http.get<UserRef[]>('/api/employees'); }
  customers() { return this.http.get<UserRef[]>('/api/customers'); }
  employee(id: number) { return this.http.get<Person>(`/api/employees/${id}`); }
  customer(id: number) { return this.http.get<Person>(`/api/customers/${id}`); }
  employeeTickets(id: number) { return this.http.get<TicketDto[]>(`/api/employees/${id}/tickets`); }
  customerTickets(id: number) { return this.http.get<TicketDto[]>(`/api/customers/${id}/tickets`); }
  searchComments(q: string) { return this.http.get<CommentSearchResult[]>('/api/comments', { params: new HttpParams().set('q', q) }); }
  auditLog(entityId: string, page: number, size: number) {
    let p = new HttpParams().set('page', page).set('size', size);
    if (entityId.trim() !== '' && !isNaN(Number(entityId))) p = p.set('entityId', entityId.trim());
    return this.http.get<AuditPage>('/api/audit-log', { params: p });
  }
  metrics() { return this.http.get<Metrics>('/api/metrics'); }
}

/** The API's error text (legacy messages) from a failed call. */
export function errorText(e: unknown): string {
  const body = (e as { error?: { message?: string }; status?: number });
  return body?.error?.message ?? (body?.status === 404 ? 'That record was not found.' : body?.status === 403 ? 'You are not allowed to do that.'
    : body?.status === 401 ? 'Please sign in.' : 'Something went wrong.');
}
