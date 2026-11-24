import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './layout.component.html'
})
export class AdminLayoutComponent implements OnInit {
  companies = signal<Company[]>([]);
  activeTenantKey = signal<string>('');
  activeTenantName = signal<string>('Select Tenant');
  isTenantMenuOpen = signal<boolean>(false);

  constructor(public api: ApiService, private route: ActivatedRoute, private router: Router) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['tenant']) {
        this.api.setTenant(params['tenant'], params['tenant']);
      }
    });

    this.loadCompanies();
  }

  loadCompanies() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
        if (res.data && res.data.length > 0) {
          const stored = this.api.activeTenantKey();
          const match = res.data.find(c => c.key === stored) || res.data[0];
          this.api.setTenant(match.key, match.name);
          this.activeTenantKey.set(match.key);
          this.activeTenantName.set(match.name);
        }
      }
    });
  }

  switchTenant(comp: Company) {
    this.api.setTenant(comp.key, comp.name);
    this.activeTenantKey.set(comp.key);
    this.activeTenantName.set(comp.name);
    this.isTenantMenuOpen.set(false);
    const user = {
      id: comp.id,
      displayName: comp.admin || comp.name,
      email: comp.email,
      organization: comp.name,
      key: comp.key
    };
    this.api.currentAdminUser.set(user);
    try { localStorage.setItem('admin_user', JSON.stringify(user)); } catch (e) {}
    // Refresh current route
    window.location.reload();
  }

  getAdminName(): string {
    const user = this.api.currentAdminUser();
    return user?.displayName || this.api.activeTenantName() || 'Admin';
  }

  getAdminEmail(): string {
    return this.api.currentAdminUser()?.email || '';
  }

  getInitials(): string {
    const name = this.getAdminName();
    return name.split(' ').filter(n => n.length > 0).map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'AD';
  }

  logout() {
    this.api.logoutAdmin();
    this.router.navigate(['/admin/login']);
  }
}
