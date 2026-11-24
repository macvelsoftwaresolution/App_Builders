import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, AppMapping, TenantUser } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './dashboard.component.html'
})
export class AdminDashboardComponent implements OnInit {
  tenantName = signal<string>('Acme Technologies');
  stats = signal({
    purchasedApps: 3,
    totalUsers: 248,
    activeUsers: 216,
    userMonthChange: '+1% this month',
    activeTeamPercentage: '87% of your team'
  });

  apps = signal<AppMapping[]>([]);
  users = signal<TenantUser[]>([]);
  isLoading = signal(true);
  userSearch = '';

  // Add User Drawer
  isAddUserOpen = signal(false);
  newUser = {
    name: '',
    email: '',
    app_access: 'App 1, App 2',
    status: 'Active'
  };

  constructor(public api: ApiService) {}

  ngOnInit() {
    this.loadDashboardData();
  }

  loadDashboardData() {
    this.isLoading.set(true);
    this.api.getAdminDashboard().subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.tenantName) {
          this.tenantName.set(res.tenantName);
        }
        if (res.data?.stats) {
          this.stats.set(res.data.stats);
        }
        if (res.data?.apps && res.data.apps.length > 0) {
          this.apps.set(res.data.apps);
        } else {
          this.apps.set([
            {
              id: 1,
              num: '01',
              name: 'Eluthukkal app',
              users_count: 128,
              status: 'Published',
              desc: "Your team's everyday workspace.",
              app_link: 'https://eluthukkal.macvelsoftware.com',
              admin_link: 'https://eluthukkal.macvelsoftware.com/admin',
              btn_label: 'Open Application',
              content_editable: true,
              purchase_status: 'Active',
              qr_enabled: true
            },
            {
              id: 2,
              num: '02',
              name: 'Alphabets app',
              users_count: 76,
              status: 'Published',
              desc: 'Keep information moving forward.',
              app_link: 'https://alphabets.macvelsoftware.com',
              admin_link: 'https://alphabets.macvelsoftware.com/admin',
              btn_label: 'Open Application',
              content_editable: true,
              purchase_status: 'Active',
              qr_enabled: true
            },
            {
              id: 3,
              num: '03',
              name: '3d image',
              users_count: 44,
              status: 'Hidden',
              desc: 'A new space, ready when you are.',
              app_link: '',
              admin_link: '',
              btn_label: 'Open Application',
              content_editable: true,
              purchase_status: 'Active',
              qr_enabled: true
            }
          ]);
        }

        if (res.data?.recentUsers && res.data.recentUsers.length > 0) {
          this.users.set(res.data.recentUsers);
        } else {
          this.users.set([
            { id: 'USR-001', company_key: 'acme', name: 'Priya Kumar', email: 'priya@acme.com', app_access: 'App 1, App 2', status: 'Active' },
            { id: 'USR-002', company_key: 'acme', name: 'Arun Raj', email: 'arun@acme.com', app_access: 'App 1, App 3', status: 'Active' },
            { id: 'USR-003', company_key: 'acme', name: 'Meena Devi', email: 'meena@acme.com', app_access: 'App 2', status: 'Invited' }
          ]);
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  toggleContentEditable(app: AppMapping) {
    app.content_editable = !app.content_editable;
    this.api.updateApp(app.id, { content_editable: app.content_editable }).subscribe();
  }

  openApplication(app: AppMapping) {
    if (app.app_link) {
      window.open(app.app_link, '_blank');
    } else {
      alert(`No link configured yet for ${app.name}. You can map it in Super Admin Property.`);
    }
  }

  openAdminPage(app: AppMapping) {
    if (app.admin_link) {
      window.open(app.admin_link, '_blank');
    } else {
      alert(`No admin link configured yet for ${app.name}.`);
    }
  }

  saveNewUser() {
    if (!this.newUser.name || !this.newUser.email) return;
    this.api.createTenantUser(this.newUser).subscribe({
      next: (res) => {
        this.isAddUserOpen.set(false);
        this.newUser = { name: '', email: '', app_access: 'App 1, App 2', status: 'Active' };
        this.loadDashboardData();
      }
    });
  }

  deleteUser(userId: string) {
    if (confirm('Delete this user?')) {
      this.api.deleteTenantUser(userId).subscribe({
        next: () => {
          this.loadDashboardData();
        }
      });
    }
  }

  get filteredUsers(): TenantUser[] {
    const s = this.userSearch.toLowerCase();
    if (!s) return this.users();
    return this.users().filter(u => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
  }
}
