# master-antique-repair-angular

Angular front end for the Spring/Angular conversion of Master Antique Repair (step 2, with `../master-antique-repair-spring`). Angular 22, standalone components and signals. Built on Node 24 (Node 21 is too old for the current CLI).

**Status (2026-12-28):** customer, employee and manager screens against the Spring API, with unit tests (9 passing). Not done: account management screens (add/edit/delete users; waits for the security stage), real sign-in, charts (metrics are tables), end-to-end run against a live Spring server (no seed data yet), visual comparison, the BFF session cookie and CSRF handling.

**Temporary sign-in.** `src/app/session.ts` holds a test identity (user id and role) in memory and an interceptor sends it as `X-Test-User-Id` / `X-Test-Role`, which only the API's `test-identity` profile accepts. It is replaced by the Cognito/BFF session cookie. Route guards are UX only; the API enforces roles.

```bash
export PATH="/c/Users/Bilbo/tools/node-v24.24.0-win-x64:$PATH"
npm install
npx ng test --watch=false
npx ng serve            # proxies /api to http://localhost:8080
```
