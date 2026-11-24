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
  isTenantMenuOpen = signal<boolean>(false);

  constructor(public api: ApiService, private route: ActivatedRoute, private router: Router) {}

  /**
   * True when a company logged in with its own username/password.
   * They are locked to their company: no switcher, and ?tenant= in the URL is ignored.
   * Otherwise this is the Super Admin inspecting a company, who may switch between companies.
   */
  get isCompanyAdmin(): boolean {
    return this.api.isAdminLoggedIn();
  }

  ngOnInit() {
    if (this.isCompanyAdmin) {
      const own = this.api.currentAdminUser();
      if (own?.key && own.key !== this.api.activeTenantKey()) {
        this.api.setTenant(own.key, own.organization || own.key);
      }
      return;
    }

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
        }
      }
    });
  }

  toggleTenantMenu() {
    if (!this.isCompanyAdmin) this.isTenantMenuOpen.set(!this.isTenantMenuOpen());
  }

  switchTenant(comp: Company) {
    if (this.isCompanyAdmin) return;
    this.api.setTenant(comp.key, comp.name);
    this.isTenantMenuOpen.set(false);
    window.location.reload();
  }

  getAdminName(): string {
    const user = this.api.currentAdminUser();
    if (this.isCompanyAdmin) return user?.displayName || this.api.activeTenantName() || 'Admin';
    return 'Platform Admin (viewing)';
  }

  getInitials(): string {
    const name = this.isCompanyAdmin ? this.getAdminName() : 'Super Admin';
    return name.split(' ').filter(n => n.length > 0).map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'AD';
  }

  logout() {
<<<<<<< HEAD
    if (this.isCompanyAdmin) {
      this.api.logoutAdmin();
      this.router.navigate(['/']);
    } else {
      // Super Admin was only viewing this company; go back without logging them out.
      this.router.navigate(['/superadmin/tenants']);
    }
=======
    this.api.logoutAdmin();
    this.router.navigate(['/']);
>>>>>>> 993b2d663b9231f05ec726a4efe6e51e4d61d35f
  }
}
