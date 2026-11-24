import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ApiService, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-tenants',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './tenants.component.html'
})
export class SuperAdminTenantsComponent implements OnInit {
  companies = signal<Company[]>([]);
  isLoading = signal(true);
  successMessage = signal('');
  errorMessage = signal('');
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

  goToAddCompany() {
    // Navigates to dedicated page as requested!
    this.router.navigate(['/superadmin/tenants/add']);
  }

  editCompany(comp: Company) {
    // Navigates to dedicated edit page as requested!
    this.router.navigate(['/superadmin/tenants/edit', comp.key]);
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
    this.api.isAdminLoggedIn.set(true);
    localStorage.setItem('admin_auth', 'true');
    const user = {
      id: comp.id,
      displayName: comp.admin || comp.name,
      email: comp.email,
      organization: comp.name,
      key: comp.key
    };
    this.api.currentAdminUser.set(user);
    try { localStorage.setItem('admin_user', JSON.stringify(user)); } catch (e) {}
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
