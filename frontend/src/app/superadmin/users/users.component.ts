import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, Company, PlatformUser } from '../../core/services/api.service';

interface UserForm {
  company_key: string;
  name: string;
  email: string;
  app_access: string;
  status: string;
}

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

  isFormOpen = signal(false);
  isSaving = signal(false);
  editingId = signal<string | null>(null);
  errorMessage = signal('');
  successMessage = signal('');
  form: UserForm = this.blankForm();

  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor(private api: ApiService) {}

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

  openAddForm() {
    this.form = this.blankForm();
    if (this.companyFilter !== 'all') this.form.company_key = this.companyFilter;
    this.editingId.set(null);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.isFormOpen.set(true);
  }

  openEditForm(user: PlatformUser) {
    this.form = {
      company_key: user.company_key,
      name: user.name,
      email: user.email,
      app_access: user.app_access || '',
      status: user.status
    };
    this.editingId.set(user.id);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.isFormOpen.set(true);
  }

  closeForm() {
    this.isFormOpen.set(false);
    this.editingId.set(null);
  }

  saveUser() {
    if (!this.form.name.trim() || !this.form.email.trim() || (!this.editingId() && !this.form.company_key)) {
      this.errorMessage.set('Company, name and email are required.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');
    const id = this.editingId();
    const request$ = id
      ? this.api.updatePlatformUser(id, {
          name: this.form.name, email: this.form.email,
          app_access: this.form.app_access, status: this.form.status
        })
      : this.api.createPlatformUser(this.form);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.isFormOpen.set(false);
        this.successMessage.set(id ? 'User updated.' : 'User added.');
        this.editingId.set(null);
        this.loadUsers();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.errorMessage.set(err?.error?.message || err?.error?.error || 'Could not save user.');
      }
    });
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

  private blankForm(): UserForm {
    return { company_key: '', name: '', email: '', app_access: '', status: 'Active' };
  }
}
