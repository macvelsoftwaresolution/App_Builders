import { ActivatedRoute } from '@angular/router';
import { ApiService } from './api.service';

/**
 * Pages shared by Super Admin and Company Admin (Users, Contact Help) read this.
 * Routes under /admin set `data: { companyScope: true }`; those pages then show only
 * the logged-in company's data and hide the company picker.
 */
export interface CompanyScope {
  /** True on the Company Admin side. */
  scoped: boolean;
  /** The logged-in company's key when scoped, otherwise undefined. */
  companyKey?: string;
  companyName?: string;
  /** Where this section lives: '/admin' or '/superadmin'. */
  base: '/admin' | '/superadmin';
}

export function companyScope(route: ActivatedRoute, api: ApiService): CompanyScope {
  const scoped = !!route.snapshot.data['companyScope'];
  return scoped
    ? { scoped, companyKey: api.activeTenantKey() || undefined, companyName: api.activeTenantName(), base: '/admin' }
    : { scoped, base: '/superadmin' };
}
