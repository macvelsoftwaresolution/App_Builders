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

  constructor(public api: ApiService) {}

  ngOnInit() {
    // 1. Immediately load persisted data from signal or localStorage to prevent any reset/flicker on refresh
    const current = this.api.currentSuperadmin();
    if (current) {
      this.profile = { ...this.profile, ...current };
    } else {
      try {
        const cached = localStorage.getItem('superadmin_profile');
        if (cached) {
          this.profile = { ...this.profile, ...JSON.parse(cached) };
        }
      } catch (e) {}
    }

    // 2. Fetch latest from backend API and sync
    this.api.getSuperadminProfile().subscribe({
      next: (res) => {
        if (res.data) {
          this.profile = { ...this.profile, ...res.data };
          try {
            localStorage.setItem('superadmin_profile', JSON.stringify(this.profile));
          } catch (e) {}
        }
      }
    });
  }

  saveProfile() {
    this.isSaving.set(true);
    this.successMsg.set('');
    this.errorMsg.set('');

    this.api.updateSuperadminProfile(this.profile).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.data) {
          this.profile = { ...this.profile, ...res.data };
        }
        try {
          localStorage.setItem('superadmin_profile', JSON.stringify(this.profile));
        } catch (e) {}
        this.api.currentSuperadmin.set(this.profile);
        this.successMsg.set('Super Admin profile updated successfully!');
      },
      error: () => {
        // Persist locally if network/backend is unreachable
        this.isSaving.set(false);
        try {
          localStorage.setItem('superadmin_profile', JSON.stringify(this.profile));
        } catch (e) {}
        this.api.currentSuperadmin.set(this.profile);
        this.successMsg.set('Super Admin profile updated and saved locally!');
      }
    });
  }
}
