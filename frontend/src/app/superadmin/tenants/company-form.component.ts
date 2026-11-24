import { ChangeDetectorRef, Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-company-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './company-form.component.html'
})
export class SuperAdminCompanyFormComponent implements OnInit {
  isEditMode = signal<boolean>(false);
  companyKey = signal<string>('');
  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);
  errorMessage = signal<string>('');
  successMessage = signal<string>('');

  // Form Model - Starts completely blank for new company!
  company = {
    id: '',
    key: '',
    name: '',
    domain: '',
    email: '',
    phone: '',
    username: '',
    password: '',
    location: '',
    apps: '',
    admin: '',
    approval: 'Approved',
    policy: 'Updated'
  };

  constructor(
    public api: ApiService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.route.params.subscribe(params => {
      const key = params['key'];
      if (key) {
        this.isEditMode.set(true);
        this.companyKey.set(key);
        this.loadCompanyDetails(key);
      } else {
        this.isEditMode.set(false);
        // Clean blank initialization
        this.company = {
          id: '',
          key: '',
          name: '',
          domain: '',
          email: '',
          phone: '',
          username: '',
          password: '',
          location: '',
          apps: '',
          admin: '',
          approval: 'Approved',
          policy: 'Updated'
        };
      }
    });
  }

  loadCompanyDetails(key: string) {
    this.isLoading.set(true);
    this.api.getCompany(key).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.data) {
          const d = res.data;
          this.company = {
            id: d.id || '',
            key: d.key || '',
            name: d.name || '',
            domain: d.domain || '',
            email: d.email || '',
            phone: d.phone || '',
            username: d.username || '',
            // Passwords are never sent back from the server; blank here means "keep current password".
            password: '',
            location: d.location || '',
            apps: Array.isArray(d.apps) ? d.apps.map(a => a.name).join(', ') : (typeof d.apps === 'string' ? d.apps : ''),
            admin: d.admin || '',
            approval: d.approval || 'Approved',
            policy: d.policy || 'Updated'
          };
          // The app is zoneless: `company` is a plain object, so tell Angular to re-render the form.
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Could not load company details from server.');
      }
    });
  }

  saveCompany() {
    if (!this.company.name.trim()) {
      this.errorMessage.set('Company Name is required.');
      return;
    }
    this.company.username = this.company.username.trim();
    if (!/^[A-Za-z0-9._@-]{3,50}$/.test(this.company.username)) {
      this.errorMessage.set('Company Username is required: 3-50 characters, letters, numbers, dot, underscore, @ or hyphen. No spaces.');
      return;
    }
    if (!this.isEditMode() && !this.company.password) {
      this.errorMessage.set('Company Password is required so the company can log in.');
      return;
    }
    if (this.company.password && this.company.password.length < 6) {
      this.errorMessage.set('Company Password must be at least 6 characters.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');

    if (this.isEditMode()) {
      this.api.updateCompany(this.companyKey(), this.company).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('Company details updated successfully!');
          setTimeout(() => {
            this.router.navigate(['/superadmin/tenants']);
          }, 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.error || 'Failed to update company.');
        }
      });
    } else {
      this.api.createCompany(this.company).subscribe({
        next: (res) => {
          this.isSaving.set(false);
          this.successMessage.set('New company registered successfully!');
          if (res.data) {
            this.api.setTenant(res.data.key, res.data.name);
          }
          setTimeout(() => {
            this.router.navigate(['/superadmin/tenants']);
          }, 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.error || 'Failed to register company.');
        }
      });
    }
  }

  openTenantPortal() {
    if (this.company.key) {
      this.api.setTenant(this.company.key, this.company.name);
      this.api.isAdminLoggedIn.set(true);
      localStorage.setItem('admin_auth', 'true');
      const user = {
        id: this.company.id,
        displayName: this.company.admin || this.company.name,
        email: this.company.email,
        organization: this.company.name,
        key: this.company.key
      };
      this.api.currentAdminUser.set(user);
      try { localStorage.setItem('admin_user', JSON.stringify(user)); } catch (e) {}
      this.router.navigate(['/admin/dashboard'], { queryParams: { tenant: this.company.key } });
    }
  }
}
