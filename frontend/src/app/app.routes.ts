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
<<<<<<< HEAD
import { AdminUsersComponent } from './admin/users/users.component';
import { AdminUserFormComponent } from './admin/users/user-form.component';
=======
>>>>>>> bca1b8dfa7896f3dca3af03ab39972feaeb97c6b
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
<<<<<<< HEAD
      // Company Admin users: the teammate's pages (backend keeps them limited to this company).
      { path: 'users', component: AdminUsersComponent },
      { path: 'users/add', component: AdminUserFormComponent },
      { path: 'users/edit/:id', component: AdminUserFormComponent },
      // Contact Help: shared with Super Admin, limited to this company. The sidebar links here.
=======
      // Same pages as Super Admin, limited to the logged-in company (no Tenants / Property & Mapping here).
      // (admin/users/*.component files from the teammate are kept but not routed; see merge note.)
      { path: 'users', component: SuperAdminUsersComponent, data: { companyScope: true } },
      { path: 'users/add', component: SuperAdminUserFormComponent, data: { companyScope: true } },
      { path: 'users/edit/:id', component: SuperAdminUserFormComponent, data: { companyScope: true } },
>>>>>>> bca1b8dfa7896f3dca3af03ab39972feaeb97c6b
      { path: 'help', component: SuperAdminHelpComponent, data: { companyScope: true } },
      { path: 'purchase', component: AdminPurchaseComponent },
      { path: 'profile', component: AdminProfileComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
