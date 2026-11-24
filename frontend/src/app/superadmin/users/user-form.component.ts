import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService, Company } from '../../core/services/api.service';
import { CompanyScope, companyScope } from '../../core/services/company-scope';

interface UserFormModel {
  company_key: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  status: string;
  notes: string;
}

@Component({
  selector: 'app-superadmin-user-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './user-form.component.html'
})
export class SuperAdminUserFormComponent implements OnInit {
  isEditMode = signal(false);
  userId = signal('');
  companyName = signal('');
  isLoading = signal(false);
  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  companies = signal<Company[]>([]);
  companiesLoaded = signal(false);
  companyApps = signal<string[]>([]);
  isLoadingApps = signal(false);
  selectedApps = new Set<string>();
  /** Free-text extra apps, for access not listed in the company's mappings. */
  otherApps = '';

  readonly roles = ['Employee', 'Manager', 'Team Lead', 'Admin', 'Viewer'];

  user: UserFormModel = this.blank();

  readonly scope: CompanyScope;

  constructor(private api: ApiService, private router: Router, private route: ActivatedRoute) {
    this.scope = companyScope(route, api);
  }

  ngOnInit() {
    if (this.scope.scoped) {
      // Company Admin: the user always belongs to their own company.
      if (this.scope.companyKey) {
        this.companies.set([{ id: '', key: this.scope.companyKey, name: this.scope.companyName || '' } as Company]);
      }
      this.companiesLoaded.set(true);
    } else {
      this.api.getCompanies().subscribe({
        next: (res) => {
          this.companies.set(res.data || []);
          this.companiesLoaded.set(true);
        },
        error: () => {
          this.companiesLoaded.set(true);
          this.errorMessage.set('Could not load companies. Is the backend running?');
        }
      });
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.userId.set(id);
      this.loadUser(id);
    } else if (this.scope.scoped && this.scope.companyKey) {
      this.user.company_key = this.scope.companyKey;
      this.loadCompanyApps(this.scope.companyKey);
    } else {
      const preset = this.route.snapshot.queryParamMap.get('company');
      if (preset) {
        this.user.company_key = preset;
        this.loadCompanyApps(preset);
      }
    }
  }

  loadUser(id: string) {
    this.isLoading.set(true);
    this.api.getPlatformUser(id).subscribe({
      next: (res) => {
        const u = res.data;
        if (this.scope.scoped && u.company_key !== this.scope.companyKey) {
          // A company admin can only open their own users.
          this.isLoading.set(false);
          this.isEditMode.set(false);
          this.errorMessage.set('User not found.');
          this.router.navigate([`${this.scope.base}/users`]);
          return;
        }
        this.user = {
          company_key: u.company_key,
          name: u.name || '',
          email: u.email || '',
          phone: u.phone || '',
          role: u.role || '',
          department: u.department || '',
          status: u.status || 'Active',
          notes: u.notes || ''
        };
        this.companyName.set(u.company_name);
        this.applyAccessString(u.app_access || '');
        this.loadCompanyApps(u.company_key);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('User not found.');
      }
    });
  }

  onCompanyChange(key: string) {
    this.selectedApps.clear();
    this.companyApps.set([]);
    if (key) this.loadCompanyApps(key);
  }

  loadCompanyApps(key: string) {
    this.isLoadingApps.set(true);
    this.api.getCompanyApps(key).subscribe({
      next: (res) => {
        // Keep only apps that belong to this company; the endpoint falls back to shared demo data.
        const names = (res.data || [])
          .filter(a => !a.company_key || a.company_key === key)
          .map(a => a.name)
          .filter((n, i, all) => !!n && all.indexOf(n) === i);
        this.companyApps.set(names);
        this.moveUnlistedToOther();
        this.isLoadingApps.set(false);
      },
      error: () => {
        this.companyApps.set([]);
        this.moveUnlistedToOther();
        this.isLoadingApps.set(false);
      }
    });
  }

  toggleApp(name: string, checked: boolean) {
    if (checked) this.selectedApps.add(name);
    else this.selectedApps.delete(name);
  }

  saveUser() {
    this.errorMessage.set('');
    if (!this.user.company_key) return this.errorMessage.set('Please select a company.');
    if (!this.user.name.trim()) return this.errorMessage.set('Full name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.user.email.trim())) {
      return this.errorMessage.set('Please enter a valid email address.');
    }

    const payload = {
      ...this.user,
      name: this.user.name.trim(),
      email: this.user.email.trim(),
      app_access: this.accessString()
    };

    this.isSaving.set(true);
    const request$ = this.isEditMode()
      ? this.api.updatePlatformUser(this.userId(), payload)
      : this.api.createPlatformUser(payload);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.successMessage.set(this.isEditMode() ? 'User details updated.' : 'User added successfully.');
        setTimeout(() => this.router.navigate([`${this.scope.base}/users`]), 600);
      },
      error: (err) => {
        this.isSaving.set(false);
        this.errorMessage.set(err?.error?.message || err?.error?.error || 'Could not save user.');
      }
    });
  }

  initials(): string {
    return this.user.name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
  }

  selectedCompanyName(): string {
    return this.companies().find(c => c.key === this.user.company_key)?.name || this.companyName() || '—';
  }

  accessString(): string {
    const extra = this.otherApps.split(',').map(s => s.trim()).filter(Boolean);
    return [...this.selectedApps, ...extra].filter((n, i, all) => all.indexOf(n) === i).join(', ');
  }

  private applyAccessString(access: string) {
    this.selectedApps = new Set(access.split(',').map(s => s.trim()).filter(Boolean));
  }

  /** Selected apps that are not in the company's list are shown in the free-text box instead. */
  private moveUnlistedToOther() {
    const listed = new Set(this.companyApps());
    const unlisted = [...this.selectedApps].filter(a => !listed.has(a));
    unlisted.forEach(a => this.selectedApps.delete(a));
    const extra = this.otherApps.split(',').map(s => s.trim()).filter(Boolean);
    this.otherApps = [...extra, ...unlisted].filter((n, i, all) => all.indexOf(n) === i).join(', ');
  }

  private blank(): UserFormModel {
    return { company_key: '', name: '', email: '', phone: '', role: '', department: '', status: 'Active', notes: '' };
  }
}
