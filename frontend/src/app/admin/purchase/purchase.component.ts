import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService, AppMapping } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-purchase',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './purchase.component.html'
})
export class AdminPurchaseComponent implements OnInit {
  apps = signal<AppMapping[]>([]);
  isLoading = signal(true);

  constructor(public api: ApiService) {}

  ngOnInit() {
    this.loadApps();
  }

  loadApps() {
    this.isLoading.set(true);
    this.api.getAdminApps().subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.apps.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  openApp(app: AppMapping) {
    if (app.app_link) {
      window.open(app.app_link, '_blank');
    } else {
      alert(`No destination link configured for ${app.name}.`);
    }
  }
}
