import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, PlatformProfile } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html'
})
export class SuperAdminProfileComponent implements OnInit {
  profile: PlatformProfile = {
    full_name: 'Platform Administrator',
    email: 'superadmin@nexora.app',
    phone: '+91 44 5550 0100',
    role: 'Super Admin · Full Access',
    display_language: 'English',
    time_zone: 'India Standard Time (UTC+05:30)'
  };

  isSaving = signal(false);
  successMsg = signal('');
  errorMsg = signal('');

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getSuperadminProfile().subscribe({
      next: (res) => {
        if (res.data) {
          this.profile = { ...this.profile, ...res.data };
        }
      }
    });
  }

  saveProfile() {
    this.isSaving.set(true);
    this.successMsg.set('');
    this.errorMsg.set('');

    this.api.updateSuperadminProfile(this.profile).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.successMsg.set('Super Admin profile updated successfully!');
      },
      error: () => {
        this.isSaving.set(false);
        this.errorMsg.set('Failed to save profile changes.');
      }
    });
  }
}
