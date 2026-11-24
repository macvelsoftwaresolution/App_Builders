import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApiService, Company } from '../core/services/api.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './home.component.html'
})
export class HomeComponent implements OnInit {
  companies = signal<Company[]>([]);

  constructor(public api: ApiService) {}

  ngOnInit() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
      }
    });
  }

  selectTenant(comp: Company) {
    this.api.setTenant(comp.key, comp.name);
  }
}
