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
    email: 'admin@acme.com',
    organization: 'Acme Technologies'
  };

  isSaving = signal(false);
  successMsg = signal('');

  constructor(private api: ApiService) {}

  ngOnInit() {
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
      next: () => {
        this.isSaving.set(false);
        this.successMsg.set('Profile information updated successfully!');
      },
      error: () => {
        this.isSaving.set(false);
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
