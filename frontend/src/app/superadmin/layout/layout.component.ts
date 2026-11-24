import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './layout.component.html'
})
export class SuperAdminLayoutComponent {
  constructor(public api: ApiService, private router: Router) {}

  getAdminName(): string {
    return this.api.currentSuperadmin()?.full_name || 'Platform Admin';
  }

  getInitials(): string {
    const name = this.getAdminName();
    return name.split(' ').filter(n => n.length > 0).map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SA';
  }

  logout() {
    this.api.logoutSuperadmin();
    this.router.navigate(['/superadmin/login']);
  }
}
