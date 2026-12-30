# master-antique-repair-angular

Angular front end for the Spring/Angular conversion of Master Antique Repair (step 2, with `../master-antique-repair-spring`). Angular 22, standalone components and signals. Built on Node 24 (Node 21 is too old for the current CLI).

**Status (2026-12-29):** customer, employee and manager screens against the Spring API, with unit tests (11 passing) and an end-to-end run against the live Spring API loaded with the legacy regression seed (4 passing, see below). Not done: account management screens (add/edit/delete users; waits for the security stage), real sign-in, charts (metrics are tables), visual comparison, the BFF session cookie and CSRF handling.

**Temporary sign-in.** `src/app/session.ts` holds a test identity (user id and role) in memory and an interceptor sends it as `X-Test-User-Id` / `X-Test-Role`, which only the API's `test-identity` profile accepts. It is replaced by the Cognito/BFF session cookie. Route guards are UX only; the API enforces roles.

```bash
export PATH="/c/Users/Bilbo/tools/node-v24.24.0-win-x64:$PATH"
npm install
npx ng test --watch=false
npx ng serve            # proxies /api to http://localhost:8080
```

**End-to-end run (`e2e/`, Playwright).** `npm run e2e` starts the Spring API from `../master-antique-repair-spring` with its `seed` profile (the translated legacy regression seed: 1 manager, 3 employees, 8 customers, 24 tickets, in memory) on port 8081, and this app's dev server on port 4300 proxying to it, both fresh for every run. It then drives the screens in the installed Microsoft Edge (no browser download): the manager sees the legacy README's golden numbers (77 audit rows, 8 closed, 26 comments, 6/6/4 tickets per employee); customer1 submits a repair and comments; employee3 takes, completes and comments on it; the manager sees the new activity. It also checks the legacy error messages in the forms and that the API, through the same proxy, refuses a wrong role (403) and an anonymous call (401). Needs Node 24 and Maven on PATH and `JAVA_HOME` set to a JDK 21:

```bash
export PATH="/c/Users/Bilbo/tools/node-v24.24.0-win-x64:$PATH"
export JAVA_HOME="C:/Users/Bilbo/tools/jdk-21.0.13.1+2"
npm run e2e
```
