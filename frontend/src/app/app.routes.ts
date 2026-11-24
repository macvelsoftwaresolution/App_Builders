import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { SuperAdminLoginComponent } from './superadmin/login/login.component';
import { SuperAdminLayoutComponent } from './superadmin/layout/layout.component';
import { SuperAdminTenantsComponent } from './superadmin/tenants/tenants.component';
import { SuperAdminCompanyFormComponent } from './superadmin/tenants/company-form.component';
import { SuperAdminPropertyComponent } from './superadmin/property/property.component';
import { SuperAdminMappingFormComponent } from './superadmin/property/mapping-form.component';
import { SuperAdminProfileComponent } from './superadmin/profile/profile.component';
import { SuperAdminUsersComponent } from './superadmin/users/users.component';
import { SuperAdminUserFormComponent } from './superadmin/users/user-form.component';
import { SuperAdminHelpComponent } from './superadmin/help/help.component';
import { superAdminAuthGuard, adminAuthGuard } from './core/guards/auth.guard';

import { AdminLoginComponent } from './admin/login/login.component';
import { AdminLayoutComponent } from './admin/layout/layout.component';
import { AdminDashboardComponent } from './admin/dashboard/dashboard.component';
import { AdminUsersComponent } from './admin/users/users.component';
import { AdminUserFormComponent } from './admin/users/user-form.component';
import { AdminPurchaseComponent } from './admin/purchase/purchase.component';
import { AdminProfileComponent } from './admin/profile/profile.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'superadmin/login', component: SuperAdminLoginComponent },
  {
    path: 'superadmin',
    component: SuperAdminLayoutComponent,
    canActivate: [superAdminAuthGuard],
    children: [
      { path: '', redirectTo: 'tenants', pathMatch: 'full' },
      { path: 'tenants', component: SuperAdminTenantsComponent },
      { path: 'tenants/add', component: SuperAdminCompanyFormComponent },
      { path: 'tenants/edit/:key', component: SuperAdminCompanyFormComponent },
      { path: 'property', component: SuperAdminPropertyComponent },
      { path: 'property/add', component: SuperAdminMappingFormComponent },
      { path: 'property/edit/:id', component: SuperAdminMappingFormComponent },
      { path: 'profile', component: SuperAdminProfileComponent },
      { path: 'users', component: SuperAdminUsersComponent },
      { path: 'users/add', component: SuperAdminUserFormComponent },
      { path: 'users/edit/:id', component: SuperAdminUserFormComponent },
      { path: 'help', component: SuperAdminHelpComponent }
    ]
  },
  { path: 'admin/login', component: AdminLoginComponent },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminAuthGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: AdminDashboardComponent },
      // Company Admin users: the teammate's pages (backend keeps them limited to this company).
      { path: 'users', component: AdminUsersComponent },
      { path: 'users/add', component: AdminUserFormComponent },
      { path: 'users/edit/:id', component: AdminUserFormComponent },
      // Contact Help: shared with Super Admin, limited to this company. The sidebar links here.
      { path: 'help', component: SuperAdminHelpComponent, data: { companyScope: true } },
      { path: 'purchase', component: AdminPurchaseComponent },
      { path: 'profile', component: AdminProfileComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
