import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ApiService, AppMapping, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-property',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './property.component.html'
})
export class SuperAdminPropertyComponent implements OnInit {
  companies = signal<Company[]>([]);
  selectedTenantKey = signal<string>('');
  mappings = signal<AppMapping[]>([]);
  isLoading = signal(true);

  constructor(public api: ApiService, private router: Router) {}

  ngOnInit() {
    this.loadCompanies();
  }

  loadCompanies() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
        if (res.data && res.data.length > 0) {
          const current = this.api.activeTenantKey() || res.data[0].key;
          this.selectedTenantKey.set(current);
          this.loadMappings(current);
        } else {
          this.loadMappings('');
        }
      }
    });
  }

  onTenantChange(key: string) {
    this.selectedTenantKey.set(key);
    this.loadMappings(key);
  }

  loadMappings(tenantKey: string) {
    this.isLoading.set(true);
    this.api.getMappings(tenantKey).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.mappings.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  goToAddMapping() {
    // Navigates to dedicated page as requested!
    this.router.navigate(['/superadmin/property/add']);
  }

  goToEditMapping(mapping: AppMapping) {
    // Navigates to dedicated page as requested!
    this.router.navigate(['/superadmin/property/edit', mapping.id]);
  }
}
