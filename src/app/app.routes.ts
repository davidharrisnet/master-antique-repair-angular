import { Routes } from '@angular/router';
import { roleGuard } from './session';
import { Home } from './home';
import { CustomerView } from './customer-view';
import { SubmitRepair } from './submit-repair';
import { EmployeeView } from './employee-view';
import { ManagerView } from './manager-view';

// Same page paths as legacy. Guards are UX only: the API refuses what the role may not do.
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'CustomerView', component: CustomerView, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'SubmitRepair', component: SubmitRepair, canActivate: [roleGuard('CUSTOMER')] },
  { path: 'EmployeeView', component: EmployeeView, canActivate: [roleGuard('EMPLOYEE')] },
  { path: 'ManagerView', component: ManagerView, canActivate: [roleGuard('MANAGER')] },
  { path: '**', redirectTo: '' }, // RULE-055: an unknown URL goes to the home page
];
