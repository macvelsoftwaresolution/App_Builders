import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from '../services/api.service';

export const superAdminAuthGuard: CanActivateFn = (route, state) => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (api.isSuperadminLoggedIn() || localStorage.getItem('superadmin_auth') === 'true') {
    return true;
  }

  router.navigate(['/superadmin/login']);
  return false;
};

export const adminAuthGuard: CanActivateFn = (route, state) => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (api.isAdminLoggedIn() || localStorage.getItem('admin_auth') === 'true') {
    return true;
  }

  // If Super Admin is switching or inspecting tenant
  if ((api.isSuperadminLoggedIn() || localStorage.getItem('superadmin_auth') === 'true') && 
      (route.queryParams['tenant'] || localStorage.getItem('active_tenant'))) {
    return true;
  }

  router.navigate(['/admin/login']);
  return false;
};
