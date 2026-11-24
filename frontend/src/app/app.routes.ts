import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { AppLoginComponent } from './app-login/app-login.component';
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
import { AdminPurchaseComponent } from './admin/purchase/purchase.component';
import { AdminProfileComponent } from './admin/profile/profile.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  // Public: readers sign in to an app with their book's scratch code (QR can link to /app-login?code=...).
  { path: 'app-login', component: AppLoginComponent },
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
      // Same pages as Super Admin, limited to the logged-in company (no Tenants / Property & Mapping here).
      // Agreed in commit bca1b8d: admin/users/*.component files are kept but not routed.
      { path: 'users', component: SuperAdminUsersComponent, data: { companyScope: true } },
      { path: 'users/add', component: SuperAdminUserFormComponent, data: { companyScope: true } },
      { path: 'users/edit/:id', component: SuperAdminUserFormComponent, data: { companyScope: true } },
      { path: 'help', component: SuperAdminHelpComponent, data: { companyScope: true } },
      { path: 'purchase', component: AdminPurchaseComponent },
      { path: 'profile', component: AdminProfileComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
