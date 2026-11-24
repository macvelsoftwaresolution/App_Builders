import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from '../services/api.service';

export const superAdminAuthGuard: CanActivateFn = (route, state) => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (api.isSuperadminLoggedIn()) {
    return true;
  }

  router.navigate(['/superadmin/login']);
  return false;
};
