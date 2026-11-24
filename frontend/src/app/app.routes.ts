import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { SuperAdminLoginComponent } from './superadmin/login/login.component';
import { SuperAdminLayoutComponent } from './superadmin/layout/layout.component';
import { SuperAdminTenantsComponent } from './superadmin/tenants/tenants.component';
import { SuperAdminPropertyComponent } from './superadmin/property/property.component';
import { SuperAdminProfileComponent } from './superadmin/profile/profile.component';
import { SuperAdminUsersComponent } from './superadmin/users/users.component';
import { superAdminAuthGuard } from './core/guards/auth.guard';

import { AdminLayoutComponent } from './admin/layout/layout.component';
import { AdminDashboardComponent } from './admin/dashboard/dashboard.component';
import { AdminUsersComponent } from './admin/users/users.component';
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
      { path: 'property', component: SuperAdminPropertyComponent },
      { path: 'profile', component: SuperAdminProfileComponent },
      { path: 'users', component: SuperAdminUsersComponent }
    ]
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: AdminDashboardComponent },
      { path: 'users', component: AdminUsersComponent },
      { path: 'purchase', component: AdminPurchaseComponent },
      { path: 'profile', component: AdminProfileComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
