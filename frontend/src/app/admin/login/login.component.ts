import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html'
})
export class AdminLoginComponent {
  identifier = '';
  password = '';
  errorMessage = signal('');
  isLoading = signal(false);

  constructor(private api: ApiService, private router: Router) {}

  login() {
    this.errorMessage.set('');
    if (!this.identifier.trim()) {
      this.errorMessage.set('Please enter your company username or email.');
      return;
    }
    if (!this.password) {
      this.errorMessage.set('Please enter your company password.');
      return;
    }

    this.isLoading.set(true);
    const credentials = {
      email: this.identifier.trim(),
      username: this.identifier.trim(),
      password: this.password,
      role: 'admin'
    };

    this.api.login(credentials).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.success) {
          this.router.navigate(['/admin/dashboard']);
        } else {
          this.errorMessage.set(res.error || 'Invalid company username or password.');
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.error || 'Invalid company username or password. Please verify your credentials.');
      }
    });
  }
}
