import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, AppLoginResponse } from '../core/services/api.service';

/**
 * Public sign-in page for readers: scratch code + name + email.
 * After signing in they appear on their publisher's Users page, then the app opens.
 * A QR code can link here as /app-login?code=XXXX to pre-fill the code.
 */
@Component({
  selector: 'app-app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app-login.component.html'
})
export class AppLoginComponent implements OnInit {
  form = { scratch_code: '', name: '', email: '', phone: '' };
  isLoading = signal(false);
  errorMessage = signal('');
  result = signal<AppLoginResponse | null>(null);

  constructor(private api: ApiService, private route: ActivatedRoute) {}

  ngOnInit() {
    const code = this.route.snapshot.queryParamMap.get('code');
    if (code) this.form.scratch_code = code;
  }

  submit() {
    this.errorMessage.set('');
    const f = this.form;
    if (!f.scratch_code.trim()) return this.errorMessage.set('Enter the scratch code from your book.');
    if (!f.name.trim()) return this.errorMessage.set('Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return this.errorMessage.set('Enter a valid email address.');

    this.isLoading.set(true);
    this.api.appLogin({
      scratch_code: f.scratch_code.trim(),
      name: f.name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim() || undefined
    }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.result.set(res);
      },
      error: (err) => {
        this.isLoading.set(false);
        if (err?.status === 429) {
          this.errorMessage.set('Too many attempts. Please wait a minute and try again.');
        } else {
          this.errorMessage.set(err?.error?.error || err?.error?.message || 'Could not sign in. Please try again.');
        }
      }
    });
  }

  openApp() {
    const link = this.result()?.app.app_link;
    if (link) window.location.href = link;
  }
}
