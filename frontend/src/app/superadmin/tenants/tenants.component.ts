import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-tenants',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenants.component.html'
})
export class SuperAdminTenantsComponent implements OnInit {
  companies = signal<Company[]>([]);
  isLoading = signal(true);
  isFormOpen = signal(false);
  isSaving = signal(false);
  successMessage = signal('');
  errorMessage = signal('');

  // Form Fields - Strictly start empty
  newCompany = {
    name: '',
    domain: '',
    email: '',
    phone: '',
    location: '',
    apps: '',
    admin: '',
    approval: 'Approved',
    policy: 'Updated'
  };

  selectedCompany: Company | null = null;
  searchQuery = '';

  constructor(public api: ApiService, private router: Router) {}

  ngOnInit() {
    this.loadCompanies();
  }

  loadCompanies() {
    this.isLoading.set(true);
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.companies.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  openAddCompanyForm() {
    // Reset all fields to completely blank
    this.newCompany = {
      name: '',
      domain: '',
      email: '',
      phone: '',
      location: '',
      apps: '',
      admin: '',
      approval: 'Approved',
      policy: 'Updated'
    };
    this.selectedCompany = null;
    this.errorMessage.set('');
    this.successMessage.set('');
    this.isFormOpen.set(true);
  }

  closeForm() {
    this.isFormOpen.set(false);
    this.selectedCompany = null;
  }

  saveCompany() {
    if (!this.newCompany.name.trim()) {
      this.errorMessage.set('Company Name is required.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');

    if (this.selectedCompany) {
      // Update existing company
      this.api.updateCompany(this.selectedCompany.key, this.newCompany).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('Company updated successfully!');
          this.closeForm();
          this.loadCompanies();
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.error || 'Failed to update company.');
        }
      });
    } else {
      // Create new company
      this.api.createCompany(this.newCompany).subscribe({
        next: (res) => {
          this.isSaving.set(false);
          this.successMessage.set('Company registered successfully!');
          this.closeForm();
          this.loadCompanies();
          // Auto select as active tenant
          if (res.data) {
            this.api.setTenant(res.data.key, res.data.name);
          }
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.error || 'Failed to register company.');
        }
      });
    }
  }

  editCompany(comp: Company) {
    this.selectedCompany = comp;
    this.newCompany = {
      name: comp.name || '',
      domain: comp.domain || '',
      email: comp.email || '',
      phone: comp.phone || '',
      location: comp.location || '',
      apps: comp.apps || '',
      admin: comp.admin || '',
      approval: comp.approval || 'Approved',
      policy: comp.policy || 'Updated'
    };
    this.isFormOpen.set(true);
  }

  deleteCompany(key: string, event: Event) {
    event.stopPropagation();
    if (confirm('Are you sure you want to delete this company tenant?')) {
      this.api.deleteCompany(key).subscribe({
        next: () => {
          this.loadCompanies();
        }
      });
    }
  }

  openTenantPortal(comp: Company) {
    this.api.setTenant(comp.key, comp.name);
    this.router.navigate(['/admin/dashboard'], { queryParams: { tenant: comp.key } });
  }

  get filteredCompanies(): Company[] {
    const q = this.searchQuery.toLowerCase();
    if (!q) return this.companies();
    return this.companies().filter(c => 
      c.name.toLowerCase().includes(q) || 
      (c.domain && c.domain.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  }
}
