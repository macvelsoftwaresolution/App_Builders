import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, Company, PlatformUser } from '../../core/services/api.service';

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

  errorMessage = signal('');
  successMessage = signal('');

  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor(private api: ApiService, private router: Router) {}

  ngOnInit() {
    this.api.getCompanies().subscribe({
      next: (res) => this.companies.set(res.data || [])
    });
    this.loadUsers();
  }

  loadUsers() {
    this.isLoading.set(true);
    this.api.getPlatformUsers({
      search: this.searchQuery.trim(),
      status: this.statusFilter,
      company: this.companyFilter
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
    const queryParams = this.companyFilter !== 'all' ? { company: this.companyFilter } : {};
    this.router.navigate(['/superadmin/users/add'], { queryParams });
  }

  goToAddCompany() {
    this.router.navigate(['/superadmin/tenants/add']);
  }

  openEditPage(user: PlatformUser) {
    this.router.navigate(['/superadmin/users/edit', user.id]);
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
