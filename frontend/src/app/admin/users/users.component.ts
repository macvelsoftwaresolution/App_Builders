import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, TenantUser } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html'
})
export class AdminUsersComponent implements OnInit {
  users = signal<TenantUser[]>([]);
  selectedUser = signal<TenantUser | null>(null);
  isLoading = signal(true);
  
  searchQuery = '';
  statusFilter = 'all';

  isAddModalOpen = signal(false);
  newUser = {
    name: '',
    email: '',
    app_access: 'App 1, App 2',
    status: 'Active'
  };

  totalUsers = signal(248);
  activeUsers = signal(216);
  applicationsCount = signal(3);

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.isLoading.set(true);
    this.api.getAdminUsers(this.searchQuery, this.statusFilter).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const data = res.data || [];
        this.users.set(data);
        if (data.length > 0 && !this.selectedUser()) {
          this.selectedUser.set(data[0]);
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  onSearchChange() {
    this.loadUsers();
  }

  onStatusChange() {
    this.loadUsers();
  }

  viewUser(user: TenantUser) {
    this.selectedUser.set(user);
  }

  deleteUser(userId: string, event: Event) {
    event.stopPropagation();
    if (confirm('Are you sure you want to delete this user?')) {
      this.api.deleteTenantUser(userId).subscribe({
        next: () => {
          this.loadUsers();
          if (this.selectedUser()?.id === userId) {
            this.selectedUser.set(null);
          }
        }
      });
    }
  }

  saveNewUser() {
    if (!this.newUser.name || !this.newUser.email) return;
    this.api.createTenantUser(this.newUser).subscribe({
      next: () => {
        this.isAddModalOpen.set(false);
        this.newUser = { name: '', email: '', app_access: 'App 1, App 2', status: 'Active' };
        this.loadUsers();
      }
    });
  }
}
