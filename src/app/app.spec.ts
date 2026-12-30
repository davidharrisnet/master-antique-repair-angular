import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Api, TicketDto } from './api';
import { Session, identityInterceptor, roleGuard } from './session';
import { CustomerView } from './customer-view';
import { EmployeeView } from './employee-view';
import { ManagerView } from './manager-view';
import { SubmitRepair } from './submit-repair';
import { TicketList } from './tickets';
import { routes } from './app.routes';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), provideHttpClient(withInterceptors([identityInterceptor])), provideHttpClientTesting()],
  });
  return TestBed.inject(HttpTestingController);
}
const ticket = (o: Partial<TicketDto> = {}): TicketDto => ({
  id: 7, state: 'SUBMITTED', description: 'clock', customer: { id: 1, userName: 'alice', deleted: false, role: 'CUSTOMER' }, assignee: null,
  submittedDate: null, assignedDate: null, completedDate: null, comments: [], ...o,
});

describe('identity and guards (temporary test identity)', () => {
  it('sends the test identity headers only when signed in', () => {
    const http = setup();
    const api = TestBed.inject(Api);
    api.myTickets().subscribe();
    expect(http.expectOne('/api/tickets/mine').request.headers.has('X-Test-Role')).toBe(false);
    TestBed.inject(Session).signIn(5, 'CUSTOMER');
    api.myTickets().subscribe();
    const r = http.expectOne('/api/tickets/mine').request;
    expect(r.headers.get('X-Test-User-Id')).toBe('5');
    expect(r.headers.get('X-Test-Role')).toBe('CUSTOMER');
  });

  it('role guard (UX only) sends the wrong role home', () => {
    setup();
    const s = TestBed.inject(Session);
    s.signIn(1, 'CUSTOMER');
    TestBed.runInInjectionContext(() => {
      expect(roleGuard('CUSTOMER')({} as never, {} as never)).toBe(true);
      expect(String(roleGuard('MANAGER')({} as never, {} as never))).toBe('/');
    });
  });

  it('an unknown URL goes to the home page (RULE-055)', async () => {
    setup();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/nope');
    expect(router.url).toBe('/');
  });
});

describe('pages', () => {
  it('RULE-029: a customer with no tickets sees the empty message', async () => {
    const http = setup();
    const f = TestBed.createComponent(CustomerView);
    http.expectOne('/api/tickets/mine').flush([]);
    await f.whenStable();
    expect((f.nativeElement as HTMLElement).textContent).toContain("You haven't submitted any repair requests yet.");
  });

  it('RULE-041: an employee with no tickets sees the empty message', async () => {
    const http = setup();
    const f = TestBed.createComponent(EmployeeView);
    http.expectOne('/api/tickets/unassigned').flush([]);
    http.expectOne('/api/tickets/assigned-to-me').flush([]);
    await f.whenStable();
    expect((f.nativeElement as HTMLElement).textContent).toContain("You haven't picked up any tickets yet.");
  });

  it('RULE-058: an empty description is not sent and shows the message', async () => {
    const http = setup();
    const f = TestBed.createComponent(SubmitRepair);
    f.componentInstance.description = '   ';
    f.componentInstance.submit();
    await f.whenStable();
    http.expectNone('/api/tickets');
    expect(f.componentInstance.error()).toBe('Please describe the item and the repair needed.');
  });

  it('shows the server message when a comment is refused (LD-06 fixed in the UI)', async () => {
    const http = setup();
    const f = TestBed.createComponent(CustomerView);
    http.expectOne('/api/tickets/mine').flush([ticket()]);
    f.componentInstance.open(ticket());
    f.componentInstance.text = 'hi';
    f.componentInstance.post();
    http.expectOne('/api/tickets/7/comments').flush({ message: 'Comments can only be added to completed tickets.' }, { status: 400, statusText: 'Bad Request' });
    expect(f.componentInstance.error()).toBe('Comments can only be added to completed tickets.');
  });

  it('RULE-SEC-08: user text is escaped, not interpreted as markup', async () => {
    setup();
    const f = TestBed.createComponent(TicketList);
    f.componentRef.setInput('tickets', [ticket({ description: '<img src=x onerror=alert(1)>' })]);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('lists employee and customer comments apart, with the time', async () => {
    setup();
    const f = TestBed.createComponent(TicketList);
    const at = '2026-12-13T09:05:59';
    f.componentRef.setInput('tickets', [ticket({ comments: [
      { id: 1, author: { id: 5, userName: 'cust', deleted: false, role: 'CUSTOMER' }, text: 'thanks', createdAt: at },
      { id: 2, author: { id: 2, userName: 'emp', deleted: false, role: 'EMPLOYEE' }, text: 'done', createdAt: at }] })]);
    await f.whenStable();
    const parts = [...(f.nativeElement as HTMLElement).querySelectorAll('h4, p.comment')].map(e => e.textContent!.replace(/\s+/g, ' ').trim());
    expect(parts).toEqual(['Employee Comments', 'emp: done (12/13/2026 9:05 AM)', 'Customer Comments', 'cust: thanks (12/13/2026 9:05 AM)']);
  });

  it('RULE-050: the manager sees unassigned tickets only, with the customer', async () => {
    const http = setup();
    const f = TestBed.createComponent(ManagerView);
    f.componentInstance.show('Unassigned');
    http.expectOne('/api/tickets').flush([ticket(),
      ticket({ id: 8, description: 'taken', assignee: { id: 2, userName: 'emp', deleted: false, role: 'EMPLOYEE' } })]);
    await f.whenStable();
    const text = (f.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Customer: alice');
    expect(text).not.toContain('taken');
  });

  it('shows (unassigned) and the Deleted label', async () => {
    setup();
    const f = TestBed.createComponent(TicketList);
    f.componentRef.setInput('tickets', [ticket({ customer: { id: 1, userName: 'gone', deleted: true, role: 'CUSTOMER' } })]);
    await f.whenStable();
    const text = (f.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('(unassigned)');
    expect(text).toContain('(Deleted)');
  });
});
