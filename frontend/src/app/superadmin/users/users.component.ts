import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, AppUserStats, Company, PlatformUser } from '../../core/services/api.service';
import { CompanyScope, companyScope } from '../../core/services/company-scope';

@Component({
  selector: 'app-superadmin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html'
})
export class SuperAdminUsersComponent implements OnInit {
  users = signal<PlatformUser[]>([]);
  companies = signal<Company[]>([]);
  summary = signal({ total: 0, active: 0, invited: 0, companies: 0 });
  isLoading = signal(true);

  searchQuery = '';
  statusFilter = 'all';
  companyFilter = 'all';

  /** Apps of the current company with their user/login counts; drives the app tabs. */
  appStats = signal<AppUserStats[]>([]);
  /** Selected app (mapping id) or null for all apps. Kept in the URL as ?app=. */
  appFilter = signal<number | null>(null);
  selectedApp = computed(() => this.appStats().find(a => a.id === this.appFilter()) || null);

  errorMessage = signal('');
  successMessage = signal('');

  private searchTimer?: ReturnType<typeof setTimeout>;
  readonly scope: CompanyScope;

  constructor(private api: ApiService, private router: Router, private route: ActivatedRoute) {
    this.scope = companyScope(route, api);
    const app = Number(route.snapshot.queryParamMap.get('app'));
    if (app) this.appFilter.set(app);
  }

  ngOnInit() {
    if (this.scope.scoped) {
      // Company Admin: only their own company, never the list of other companies.
      this.companyFilter = this.scope.companyKey || '__none__';
      if (this.scope.companyKey) {
        this.companies.set([{ id: '', key: this.scope.companyKey, name: this.scope.companyName || '' } as Company]);
      }
    } else {
      this.api.getCompanies().subscribe({
        next: (res) => this.companies.set(res.data || [])
      });
    }
    this.loadAppStats();
    this.loadUsers();
  }

  /** Apps whose own users can be pulled in (API URL + key set by the Super Admin). */
  connectedApps = computed(() => this.appStats().filter(a => a.connected));
  isSyncing = signal(false);
  private autoSynced = false;

  loadAppStats() {
    this.api.getAppUserStats(this.companyFilter).subscribe({
      next: (res) => {
        this.appStats.set(res.data || []);
        // Company Admin: bring in new app sign-ups each time the page opens.
        if (this.scope.scoped && !this.autoSynced && this.connectedApps().length > 0) {
          this.autoSynced = true;
          this.syncAppUsers(true);
        }
      }
    });
  }

  /** Pulls the users of every connected app (of the shown company) in, then reloads. */
  syncAppUsers(quiet = false) {
    const apps = this.connectedApps();
    if (apps.length === 0 || this.isSyncing()) return;
    this.isSyncing.set(true);
    if (!quiet) {
      this.successMessage.set('');
      this.errorMessage.set('');
    }

    let created = 0, linked = 0, pending = apps.length;
    const errors: string[] = [];
    const done = () => {
      if (--pending > 0) return;
      this.isSyncing.set(false);
      if (errors.length) {
        this.errorMessage.set(`Sync problem: ${errors.join('; ')}`);
      } else if (!quiet || created + linked > 0) {
        this.successMessage.set(`App users synced: ${created} new, ${linked} matched existing users.`);
      }
      this.loadAppStatsOnly();
      this.loadUsers();
    };

    for (const a of apps) {
      const call = this.scope.scoped ? this.api.syncAdminAppUsers(a.id) : this.api.syncMappingUsers(a.id);
      call.subscribe({
        next: (res) => {
          created += res.stats?.created || 0;
          linked += res.stats?.linked || 0;
          done();
        },
        error: (err) => {
          errors.push(`${a.name}: ${err.error?.error || 'sync failed'}`);
          done();
        }
      });
    }
  }

  private loadAppStatsOnly() {
    this.api.getAppUserStats(this.companyFilter).subscribe({
      next: (res) => this.appStats.set(res.data || [])
    });
  }

  /** Super Admin changed company: refresh the app tabs and drop an app from another company. */
  onCompanyChange() {
    this.selectApp(null, false);
    this.loadAppStats();
    this.loadUsers();
  }

  selectApp(id: number | null, reload = true) {
    this.appFilter.set(id);
    this.router.navigate([], { relativeTo: this.route, queryParams: { app: id }, queryParamsHandling: 'merge', replaceUrl: true });
    if (reload) this.loadUsers();
  }

  loadUsers() {
    this.isLoading.set(true);
    this.api.getPlatformUsers({
      search: this.searchQuery.trim(),
      status: this.statusFilter,
      company: this.companyFilter,
      app: this.appFilter()
    }).subscribe({
      next: (res) => {
        this.users.set(res.data || []);
        if (res.summary) this.summary.set(res.summary);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load users. Is the backend running?');
        this.isLoading.set(false);
      }
    });
  }

  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadUsers(), 300);
  }

  openAddPage() {
    const queryParams = !this.scope.scoped && this.companyFilter !== 'all' ? { company: this.companyFilter } : {};
    this.router.navigate([`${this.scope.base}/users/add`], { queryParams });
  }

  goToAddCompany() {
    this.router.navigate(['/superadmin/tenants/add']);
  }

  openEditPage(user: PlatformUser) {
    this.router.navigate([`${this.scope.base}/users/edit`, user.id]);
  }

  deleteUser(user: PlatformUser) {
    if (!confirm(`Delete ${user.name} (${user.id}) from ${user.company_name}?`)) return;
    this.api.deletePlatformUser(user.id).subscribe({
      next: () => {
        this.successMessage.set('User removed.');
        this.loadUsers();
      },
      error: () => this.errorMessage.set('Could not delete user.')
    });
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
  }

  statusBadge(status: string): string {
    if (status === 'Active') return 'badge-green';
    if (status === 'Suspended') return 'badge-red';
    return 'badge-yellow';
  }
}
