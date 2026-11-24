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

  logout() {
    this.api.logoutSuperadmin();
    this.router.navigate(['/superadmin/login']);
  }
}
