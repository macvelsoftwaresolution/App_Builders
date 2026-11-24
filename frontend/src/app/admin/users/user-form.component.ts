import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService, TenantUser } from '../../core/services/api.service';

interface UserFormModel {
  name: string;
  email: string;
  phone: string;
  app_access: string;
  status: string;
  role: string;
  department: string;
}

@Component({
  selector: 'app-admin-user-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './user-form.component.html'
})
export class AdminUserFormComponent implements OnInit {
  isEditMode = signal(false);
  userId = signal('');
  isLoading = signal(false);
  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  availableApps = signal<string[]>([]);
  selectedApps = new Set<string>();

  user: UserFormModel = {
    name: '',
    email: '',
    phone: '',
    app_access: '',
    status: 'Active',
    role: '',
    department: ''
  };

  constructor(
    public api: ApiService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    this.loadApps();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.userId.set(id);
      this.loadUser(id);
    }
  }

  loadApps() {
    this.api.getAdminApps().subscribe({
      next: (res) => {
        const appNames = (res.data || []).map(a => a.name).filter(Boolean);
        this.availableApps.set(appNames);
        if (!this.isEditMode() && appNames.length > 0 && !this.user.app_access) {
          this.toggleAppSelection(appNames[0]);
        }
      }
    });
  }

  loadUser(id: string) {
    this.isLoading.set(true);
    this.api.getTenantUser(id).subscribe({
      next: (res) => {
        const u = res.data;
        if (u) {
          this.user = {
            name: u.name || '',
            email: u.email || '',
            phone: u.phone || '',
            app_access: u.app_access || '',
            status: u.status || 'Active',
            role: u.role || '',
            department: u.department || ''
          };
          this.parseAppAccess(u.app_access || '');
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.api.getAdminUsers().subscribe({
          next: (res) => {
            const match = (res.data || []).find((u: TenantUser) => u.id === id);
            if (match) {
              this.user = {
                name: match.name || '',
                email: match.email || '',
                phone: (match as any).phone || '',
                app_access: match.app_access || '',
                status: match.status || 'Active',
                role: (match as any).role || '',
                department: (match as any).department || ''
              };
              this.parseAppAccess(match.app_access || '');
            } else {
              this.errorMessage.set('User not found.');
            }
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.errorMessage.set('Could not load user details.');
          }
        });
      }
    });
  }

  parseAppAccess(accessStr: string) {
    this.selectedApps.clear();
    accessStr.split(',').map(s => s.trim()).filter(Boolean).forEach(a => {
      this.selectedApps.add(a);
    });
  }

  isAppSelected(appName: string): boolean {
    return this.selectedApps.has(appName);
  }

  toggleAppSelection(appName: string) {
    if (this.selectedApps.has(appName)) {
      this.selectedApps.delete(appName);
    } else {
      this.selectedApps.add(appName);
    }
    this.user.app_access = Array.from(this.selectedApps).join(', ');
  }

  saveUser() {
    if (!this.user.name.trim()) {
      this.errorMessage.set('Please enter the user full name.');
      return;
    }
    if (!this.user.email.trim()) {
      this.errorMessage.set('Please enter a valid email address.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');

    const payload = { ...this.user };

    if (this.isEditMode()) {
      this.api.updateTenantUser(this.userId(), payload).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('User updated successfully!');
          setTimeout(() => this.router.navigate(['/admin/users']), 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.message || 'Failed to update user.');
        }
      });
    } else {
      this.api.createTenantUser(payload).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('User created successfully!');
          setTimeout(() => this.router.navigate(['/admin/users']), 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.message || 'Failed to create user.');
        }
      });
    }
  }
}
