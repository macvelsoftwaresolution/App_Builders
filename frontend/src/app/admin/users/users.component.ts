import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ApiService, TenantUser } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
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
    app_access: '',
    status: 'Active'
  };

  totalUsers = signal(0);
  activeUsers = signal(0);
  applicationsCount = signal(0);

  constructor(public api: ApiService) {}

  ngOnInit() {
    this.loadUsers();
    this.loadAppsCount();
  }

  loadAppsCount() {
    this.api.getAdminApps().subscribe({
      next: (res) => {
        const count = res.data?.length || 0;
        this.applicationsCount.set(count);
        if (res.data && res.data.length > 0 && !this.newUser.app_access) {
          this.newUser.app_access = res.data.map(a => a.name).join(', ');
        }
      }
    });
  }

  loadUsers() {
    this.isLoading.set(true);
    this.api.getAdminUsers(this.searchQuery, this.statusFilter).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const data = res.data || [];
        this.users.set(data);
        this.totalUsers.set(res.total ?? data.length);
        this.activeUsers.set(data.filter(u => u.status === 'Active').length);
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
        this.newUser = { 
          name: '', 
          email: '', 
          app_access: this.newUser.app_access, 
          status: 'Active' 
        };
        this.loadUsers();
      }
    });
  }
}
