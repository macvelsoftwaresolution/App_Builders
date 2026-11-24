import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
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

  constructor(
    public api: ApiService, 
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      const qTenant = params['tenant'];
      this.loadCompanies(qTenant);
    });
  }

  loadCompanies(presetTenant?: string) {
    this.api.getCompanies().subscribe({
      next: (res) => {
        const comps = res.data || [];
        this.companies.set(comps);
        if (comps.length > 0) {
          const current = presetTenant || this.selectedTenantKey() || this.api.activeTenantKey() || comps[0].key;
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
    this.router.navigate(['/superadmin/property/add'], {
      queryParams: { tenant: this.selectedTenantKey() }
    });
  }

  goToEditMapping(mapping: AppMapping) {
    this.router.navigate(['/superadmin/property/edit', mapping.id]);
  }

  deleteMapping(id: number, event: Event) {
    event.stopPropagation();
    if (confirm('Are you sure you want to delete this application mapping?')) {
      this.api.deleteMapping(id).subscribe({
        next: () => {
          this.loadMappings(this.selectedTenantKey());
        }
      });
    }
  }
}
