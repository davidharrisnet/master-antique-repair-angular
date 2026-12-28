import { Injectable, computed, signal } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export type Role = 'CUSTOMER' | 'EMPLOYEE' | 'MANAGER';

/**
 * TEMPORARY. Holds the test identity the Spring API's test-identity profile accepts (X-Test-User-Id,
 * X-Test-Role). It is kept in memory only (never in storage) and is replaced by the Cognito/BFF
 * session cookie in the security stage. Route guards below are UX only; the server enforces roles.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  readonly user = signal<{ id: number; role: Role } | null>(null);
  readonly role = computed(() => this.user()?.role ?? null);
  signIn(id: number, role: Role) { this.user.set({ id, role }); }
  signOut() { this.user.set(null); }
}

export const identityInterceptor: HttpInterceptorFn = (req, next) => {
  const u = inject(Session).user();
  return next(u ? req.clone({ setHeaders: { 'X-Test-User-Id': String(u.id), 'X-Test-Role': u.role } }) : req);
};

export const roleGuard = (role: Role): CanActivateFn => () => {
  const s = inject(Session);
  return s.role() === role ? true : inject(Router).parseUrl('/');
};
