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

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getAdminApps().subscribe({
      next: (res) => {
        this.apps.set(res.data || []);
      }
    });
  }
}
