import { Locator, Page, expect, test } from '@playwright/test';

/**
 * The UI against the live Spring API with the legacy regression seed (1 manager, 3 employees, 8 customers,
 * 24 tickets; see playwright.config.ts). The tests run in order and build on each other: the manager first
 * sees the untouched seed, then a customer and an employee act, then the manager sees their activity.
 * Expected numbers come from the legacy README's "Regression seed data" table.
 */

type Role = 'CUSTOMER' | 'EMPLOYEE' | 'MANAGER';

// The seed creates the manager first, so on a fresh database it has id 1. Every other id is looked up.
const MANAGER_ID = 1;
const as = (id: number, role: Role) => ({ 'X-Test-User-Id': String(id), 'X-Test-Role': role });

const NEW_REPAIR = 'Pine blanket chest — the lid hinge has torn out of the back rail.';
const COMPLETION = 'Set the hinge into a new hardwood block; the lid opens and closes cleanly.';

const ids: Record<string, number> = {};
const customer1Tickets = { completed: 0, inProgress: 0, submitted: 0 };
let newTicketId = 0;

/** The TEMPORARY development sign-in on the home page (src/app/session.ts), not a real login. */
async function signIn(page: Page, id: number, role: Role) {
  await page.goto('/');
  await page.getByLabel('User id').fill(String(id));
  await page.getByLabel('Role').selectOption(role);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** One ticket's section, found by its heading ("Ticket 12 COMPLETED"), optionally within one list. */
function ticket(page: Page, id: number, within: Page | Locator = page) {
  return within.locator('section.ticket').filter({ has: page.locator('h3', { hasText: new RegExp(`^\\s*Ticket ${id}\\s`) }) });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: 'http://localhost:4300' });
  // The seed runs just after the API starts and patches every timestamp in one final transaction; only then
  // does ticket 1's submitted date move a day or more before its completion. Wait for that.
  await expect.poll(async () => {
    const r = await api.get('/api/tickets/1', { headers: as(MANAGER_ID, 'MANAGER') });
    if (!r.ok()) return false;
    const t = await r.json();
    return t.completedDate !== null && Date.parse(t.completedDate) - Date.parse(t.submittedDate) >= 24 * 3600 * 1000;
  }, { timeout: 90_000, message: 'the seed did not finish' }).toBe(true);

  for (const path of ['/api/customers', '/api/employees']) {
    const users: { id: number; userName: string }[] = await (await api.get(path, { headers: as(MANAGER_ID, 'MANAGER') })).json();
    for (const u of users) ids[u.userName] = u.id;
  }
  const mine: { id: number; state: string }[] =
    await (await api.get('/api/tickets/mine', { headers: as(ids['customer1'], 'CUSTOMER') })).json();
  customer1Tickets.completed = mine.find(t => t.state === 'COMPLETED')!.id;
  customer1Tickets.inProgress = mine.find(t => t.state === 'INPROGRESS')!.id;
  customer1Tickets.submitted = mine.find(t => t.state === 'SUBMITTED')!.id;
  await api.dispose();
});

test('manager: the untouched seed shows the legacy golden numbers', async ({ page }) => {
  await signIn(page, MANAGER_ID, 'MANAGER');
  await expect(page).toHaveURL(/\/ManagerView$/);

  // 77 audit rows: 8 pages of 10, 4 pages of 20 with 17 on the last.
  await page.getByRole('button', { name: 'Audit log' }).click();
  await expect(page.getByText('Page 1 of 8')).toBeVisible();
  await expect(page.locator('table tr')).toHaveCount(10);
  await page.locator('select[name=size]').selectOption({ label: '20' });
  await expect(page.getByText('Page 1 of 4')).toBeVisible();
  for (let i = 2; i <= 4; i++) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText(`Page ${i} of 4`)).toBeVisible(); // Next moves on from the page last shown, so wait for it
  }
  await expect(page.locator('table tr')).toHaveCount(17);

  // Every seeded completion and comment falls inside the 7-day window.
  await page.getByRole('button', { name: 'Metrics' }).click();
  await expect(page.getByText(/Closed in period: 8 \(/)).toBeVisible();
  await expect(page.getByText(/Comments: 26\./)).toBeVisible();

  await page.getByRole('button', { name: 'Customers' }).click();
  await expect(page.locator('main ul li')).toHaveCount(8);
  await page.getByRole('button', { name: 'customer1', exact: true }).click();
  await expect(page.locator('section.ticket')).toHaveCount(3);

  // employee3 has 4 tickets, the other two 6 each.
  await page.getByRole('button', { name: 'Employees' }).click();
  await expect(page.locator('main ul li')).toHaveCount(3);
  await page.getByRole('button', { name: 'employee3', exact: true }).click();
  await expect(page.locator('section.ticket')).toHaveCount(4);
  await page.getByRole('button', { name: 'employee1', exact: true }).click();
  await expect(page.locator('section.ticket')).toHaveCount(6);

  await expect(page.locator('main p', { hasText: /^Created \d+\/\d+\/\d{4} / })).toHaveCount(1);
  await page.getByRole('button', { name: 'Unassigned' }).click();
  await expect(page.locator('section.ticket')).toHaveCount(8);
  await expect(page.locator('section.ticket', { hasText: 'Customer: customer' })).toHaveCount(8);

  await page.getByRole('button', { name: 'Comment search' }).click();
  await page.getByLabel('Text', { exact: true }).fill('drawer pull');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const results = page.locator('main p', { hasText: / on ticket \d+ by / });
  await expect(results).toHaveCount(2);
  await expect(results.filter({ hasText: 'by customer1: Picked it up today, the drawer pull matches perfectly.' })).toHaveCount(1);
  await expect(results.filter({ hasText: 'by employee1: Re-glued and dowelled the rear leg joint' })).toHaveCount(1);
  await page.getByLabel('Text', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter some text to search for.');

  await page.getByRole('button', { name: 'Tickets' }).click();
  await page.getByLabel('Ticket id').fill(String(customer1Tickets.completed));
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(ticket(page, customer1Tickets.completed)).toContainText('COMPLETED');
  await expect(ticket(page, customer1Tickets.completed)).toContainText('Victorian mahogany writing desk — left rear leg has split');
  await page.getByLabel('Ticket id').fill('abc');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByRole('alert')).toHaveText('No ticket found with that id.');
});

test('customer1: own tickets, a new repair, comments, and what the API refuses', async ({ page }) => {
  await signIn(page, ids['customer1'], 'CUSTOMER');
  await expect(page).toHaveURL(/\/CustomerView$/);
  await expect(page.locator('section.ticket')).toHaveCount(3);
  const done = ticket(page, customer1Tickets.completed);
  await expect(done).toContainText('COMPLETED');
  await expect(done).toContainText('employee1: Re-glued and dowelled the rear leg joint');
  // customer1 drew 2 follow-up comments.
  await expect(done).toContainText('customer1: Desk looks wonderful');
  await expect(done).toContainText('customer1: Picked it up today');
  await expect(done.locator('p.comment')).toHaveCount(3);
  await expect(ticket(page, customer1Tickets.inProgress)).toContainText('Assigned to: employee1');
  await expect(ticket(page, customer1Tickets.submitted)).toContainText('(unassigned)');

  await page.getByRole('link', { name: 'Submit a repair' }).click();
  await expect(page).toHaveURL(/\/SubmitRepair$/);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Please describe the item and the repair needed.');
  await page.getByLabel('Describe the item and the repair needed').fill(NEW_REPAIR);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page).toHaveURL(/\/CustomerView$/);
  await expect(page.locator('section.ticket')).toHaveCount(4);
  const created = page.locator('section.ticket', { hasText: NEW_REPAIR });
  await expect(created).toContainText('SUBMITTED');
  newTicketId = Number(/Ticket (\d+)/.exec((await created.locator('h3').textContent()) ?? '')![1]);
  expect(newTicketId).toBe(25);

  await done.getByRole('button', { name: 'Add Comment' }).click();
  await expect(page.getByRole('heading', { name: `Comment on ticket ${customer1Tickets.completed}` })).toBeVisible();
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(page.getByRole('alert')).toHaveText('Comment text is required.');
  await page.locator('textarea[name=text]').fill('Thank you again — the desk is back in the study.');
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(done).toContainText('customer1: Thank you again — the desk is back in the study.');
  await expect(done.locator('p.comment')).toHaveCount(4);

  await ticket(page, customer1Tickets.submitted).getByRole('button', { name: 'Add Comment' }).click();
  await page.locator('textarea[name=text]').fill('Any news?');
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(page.getByRole('alert')).toHaveText('Comments can only be added to completed tickets.');
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Through the same proxy the UI uses: the API refuses another role's endpoint, and anyone unidentified.
  expect((await page.request.get('/api/employees', { headers: as(ids['customer1'], 'CUSTOMER') })).status()).toBe(403);
  expect((await page.request.get('/api/tickets/mine')).status()).toBe(401);

  await page.getByRole('button', { name: 'Log off' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('employee3: takes the new repair, completes it, comments on it', async ({ page }) => {
  await signIn(page, ids['employee3'], 'EMPLOYEE');
  await expect(page).toHaveURL(/\/EmployeeView$/);
  const unassigned = page.locator('app-ticket-list').nth(0);
  const mine = page.locator('app-ticket-list').nth(1);
  // 8 seeded SUBMITTED tickets plus the new one; employee3's 4.
  await expect(unassigned.locator('section.ticket')).toHaveCount(9);
  await expect(mine.locator('section.ticket')).toHaveCount(4);
  await expect(ticket(page, newTicketId, unassigned)).toContainText('Customer: customer1');

  await ticket(page, newTicketId, unassigned).getByRole('button', { name: 'Assign to Me' }).click();
  await expect(unassigned.locator('section.ticket')).toHaveCount(8);
  await expect(mine.locator('section.ticket')).toHaveCount(5);
  await expect(ticket(page, newTicketId, mine)).toContainText('INPROGRESS');

  await page.getByRole('button', { name: `Mark Complete (ticket ${newTicketId})` }).click();
  await expect(page.getByRole('heading', { name: `Complete ticket ${newTicketId}` })).toBeVisible();
  await page.locator('textarea[name=text]').fill(COMPLETION);
  await page.getByRole('button', { name: 'Mark Complete', exact: true }).click();
  await expect(ticket(page, newTicketId, mine)).toContainText('COMPLETED');
  await expect(ticket(page, newTicketId, mine)).toContainText(`employee3: ${COMPLETION}`);
  await expect(page.getByRole('button', { name: `Mark Complete (ticket ${newTicketId})` })).toHaveCount(0);

  await ticket(page, newTicketId, mine).getByRole('button', { name: 'Add Comment' }).click();
  await page.locator('textarea[name=text]').fill('Customer notified for pickup.');
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(ticket(page, newTicketId, mine)).toContainText('employee3: Customer notified for pickup.');
});

test('manager: sees the customer and employee activity', async ({ page }) => {
  await signIn(page, MANAGER_ID, 'MANAGER');
  // 77 + CreateTicket + AddComment (customer) + AssignTicket + CompleteTicket + AddComment (employee) = 82.
  // The completion comment has no AddComment row of its own (CompleteTicket covers it), as in the seed.
  await page.getByRole('button', { name: 'Audit log' }).click();
  await expect(page.getByText('Page 1 of 9')).toBeVisible();
  await page.getByRole('button', { name: 'Metrics' }).click();
  await expect(page.getByText(/Closed in period: 9 \(/)).toBeVisible();
  await expect(page.getByText(/Comments: 29\./)).toBeVisible();
  await page.getByRole('button', { name: 'Tickets' }).click();
  await page.getByLabel('Ticket id').fill(String(newTicketId));
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(ticket(page, newTicketId)).toContainText('COMPLETED');
  await expect(ticket(page, newTicketId)).toContainText('Assigned to: employee3');
  await expect(ticket(page, newTicketId).locator('p.comment')).toHaveCount(2);
});
