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
  mappings = signal<AppMapping[]>([]);
  isLoading = signal(true);

  constructor(
    public api: ApiService, 
    private router: Router
  ) {}

  ngOnInit() {
    this.loadCompanies();
    this.loadMappings();
  }

  loadCompanies() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
      }
    });
  }

  loadMappings() {
    this.isLoading.set(true);
    this.api.getMappings('').subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.mappings.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  getCompanyName(key?: string): string {
    if (!key) return 'Default Platform';
    const c = this.companies().find(comp => comp.key === key);
    return c ? c.name : key;
  }

  goToAddMapping() {
    this.router.navigate(['/superadmin/property/add']);
  }

  goToEditMapping(mapping: AppMapping) {
    this.router.navigate(['/superadmin/property/edit', mapping.id]);
  }

  deleteMapping(id: number, event: Event) {
    event.stopPropagation();
    if (confirm('Are you sure you want to delete this application mapping?')) {
      this.api.deleteMapping(id).subscribe({
        next: () => {
          this.loadMappings();
        }
      });
    }
  }
}
