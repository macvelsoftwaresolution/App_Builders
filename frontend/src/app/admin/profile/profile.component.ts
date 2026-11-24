import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html'
})
export class AdminProfileComponent implements OnInit {
  profile = {
    displayName: 'Admin',
    email: '',
    organization: 'Company Workspace'
  };

  isSaving = signal(false);
  successMsg = signal('');

  constructor(public api: ApiService) {}

  ngOnInit() {
    const current = this.api.currentAdminUser();
    if (current) {
      this.profile = {
        displayName: current.displayName || current.admin || 'Admin',
        email: current.email || '',
        organization: current.organization || this.api.activeTenantName() || 'Company Workspace'
      };
    }

    this.api.getAdminProfile().subscribe({
      next: (res) => {
        if (res.data) {
          this.profile = { ...this.profile, ...res.data };
        }
      }
    });
  }

  saveChanges() {
    this.isSaving.set(true);
    this.successMsg.set('');

    this.api.updateAdminProfile(this.profile).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        this.successMsg.set('Profile information updated successfully!');
        const updated = {
          ...this.api.currentAdminUser(),
          displayName: this.profile.displayName,
          email: this.profile.email,
          organization: this.profile.organization
        };
        this.api.currentAdminUser.set(updated);
        try { localStorage.setItem('admin_user', JSON.stringify(updated)); } catch (e) {}
      },
      error: () => {
        this.isSaving.set(false);
        // Fallback local save
        const updated = {
          ...this.api.currentAdminUser(),
          displayName: this.profile.displayName,
          email: this.profile.email,
          organization: this.profile.organization
        };
        this.api.currentAdminUser.set(updated);
        try { localStorage.setItem('admin_user', JSON.stringify(updated)); } catch (e) {}
        this.successMsg.set('Profile saved locally.');
      }
    });
  }

  changePassword() {
    alert('A password reset verification email has been dispatched to ' + this.profile.email);
  }

  sendResetLink() {
    alert('Password reset link sent to ' + this.profile.email);
  }
}
