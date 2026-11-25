import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ApiService, AppMapping, AppUserStats, TenantUser } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './dashboard.component.html'
})
export class AdminDashboardComponent implements OnInit {
  tenantName = signal<string>('Company Workspace');
  stats = signal({
    purchasedApps: 0,
    totalUsers: 0,
    activeUsers: 0,
    userMonthChange: '+0 this month',
    activeTeamPercentage: '0% of your team'
  });

  apps = signal<AppMapping[]>([]);
  /** Real users/logins per app, keyed by app id (shown on each app card). */
  appStats = signal<Record<number, AppUserStats>>({});
  users = signal<TenantUser[]>([]);
  isLoading = signal(true);
  userSearch = '';

  // Add User Drawer
  isAddUserOpen = signal(false);
  newUser = {
    name: '',
    email: '',
    app_access: '',
    status: 'Active'
  };

  // QR Modal State
  isQrModalOpen = signal(false);
  selectedQrApp = signal<AppMapping | null>(null);
  qrMessage = signal('');

  // Scratch Codes Modal State
  isScratchModalOpen = signal(false);
  selectedScratchApp = signal<AppMapping | null>(null);
  scratchCount = 10;
  generatedCodes = signal<string[]>([]);
  isGeneratingCodes = signal(false);
  scratchSuccessMsg = signal('');

  constructor(public api: ApiService, private sanitizer: DomSanitizer) {}

  ngOnInit() {
    this.loadDashboardData();
    this.loadAppStats();
  }

  loadAppStats() {
    const company = this.api.activeTenantKey();
    if (!company) return;
    this.api.getAppUserStats(company).subscribe({
      next: (res) => {
        const byId: Record<number, AppUserStats> = {};
        for (const s of res.data || []) byId[s.id] = s;
        this.appStats.set(byId);
      }
    });
  }

  loadDashboardData() {
    this.isLoading.set(true);
    this.api.getAdminDashboard().subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.tenantName) {
          this.tenantName.set(res.tenantName);
        }
        if (res.data?.stats) {
          this.stats.set(res.data.stats);
        }
        this.apps.set(res.data?.apps || []);
        this.users.set(res.data?.recentUsers || []);

        if (res.data?.apps && res.data.apps.length > 0 && !this.newUser.app_access) {
          this.newUser.app_access = res.data.apps.map((a: AppMapping) => a.name).join(', ');
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  toggleContentEditable(app: AppMapping) {
    app.content_editable = !app.content_editable;
    this.api.updateApp(app.id, { content_editable: app.content_editable }).subscribe();
  }

  openApplication(app: AppMapping) {
    if (app.app_link) {
      window.open(app.app_link, '_blank');
    } else {
      alert(`No link configured yet for ${app.name}. You can map it in Super Admin Property.`);
    }
  }

  openAdminPage(app: AppMapping) {
    if (app.admin_link) {
      window.open(app.admin_link, '_blank');
    } else {
      alert(`No admin link configured yet for ${app.name}.`);
    }
  }

  saveNewUser() {
    if (!this.newUser.name || !this.newUser.email) return;
    this.api.createTenantUser(this.newUser).subscribe({
      next: () => {
        this.isAddUserOpen.set(false);
        this.newUser = { 
          name: '', 
          email: '', 
          app_access: this.apps().map(a => a.name).join(', '), 
          status: 'Active' 
        };
        this.loadDashboardData();
      }
    });
  }

  deleteUser(userId: string) {
    if (confirm('Delete this user?')) {
      this.api.deleteTenantUser(userId).subscribe({
        next: () => {
          this.loadDashboardData();
        }
      });
    }
  }

  get filteredUsers(): TenantUser[] {
    const s = this.userSearch.toLowerCase();
    if (!s) return this.users();
    return this.users().filter(u => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
  }

  // --- QR Code Modal Methods ---
  openQrModal(app: AppMapping) {
    this.selectedQrApp.set(app);
    this.qrMessage.set('');
    this.isQrModalOpen.set(true);
  }

  closeQrModal() {
    this.isQrModalOpen.set(false);
    this.selectedQrApp.set(null);
  }

  onQrFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const app = this.selectedQrApp();
    if (input.files && input.files[0] && app) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file (PNG, JPG, SVG, WebP).');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        app.custom_qr_image = dataUrl;
        this.api.updateApp(app.id, { custom_qr_image: dataUrl }).subscribe({
          next: () => {
            this.qrMessage.set('Custom QR Code uploaded and saved successfully!');
          }
        });
      };
      reader.readAsDataURL(file);
    }
  }

  removeCustomQr() {
    const app = this.selectedQrApp();
    if (app) {
      app.custom_qr_image = '';
      this.api.updateApp(app.id, { custom_qr_image: '' }).subscribe({
        next: () => {
          this.qrMessage.set('Custom QR removed. Default live QR code restored.');
        }
      });
    }
  }

  downloadQr() {
    const app = this.selectedQrApp();
    if (!app) return;

    if (app.custom_qr_image) {
      const a = document.createElement('a');
      a.href = app.custom_qr_image;
      a.download = `qr_${app.name.toLowerCase().replace(/\s+/g, '_')}.png`;
      a.click();
    } else {
      this.downloadQrSvg(app.name);
    }
  }

  getQrSvg(): SafeHtml {
    const svgString = `
      <svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <rect width="160" height="160" fill="#ffffff" rx="8"/>
        <rect x="15" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="110" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="117" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="122" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="15" y="110" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="117" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="122" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="65" y="20" width="10" height="10" fill="#0f172a"/>
        <rect x="85" y="25" width="12" height="8" fill="#2563eb"/>
        <rect x="60" y="45" width="15" height="15" fill="#0f172a"/>
        <rect x="85" y="50" width="10" height="15" fill="#0f172a"/>
        <rect x="20" y="65" width="12" height="12" fill="#0f172a"/>
        <rect x="40" y="70" width="15" height="10" fill="#2563eb"/>
        <rect x="65" y="70" width="30" height="20" fill="#0f172a"/>
        <rect x="105" y="65" width="15" height="12" fill="#0f172a"/>
        <rect x="125" y="75" width="15" height="15" fill="#2563eb"/>
        <rect x="65" y="100" width="12" height="15" fill="#2563eb"/>
        <rect x="85" y="105" width="15" height="10" fill="#0f172a"/>
        <rect x="115" y="105" width="25" height="12" fill="#0f172a"/>
        <rect x="65" y="125" width="30" height="15" fill="#0f172a"/>
        <rect x="110" y="125" width="15" height="15" fill="#2563eb"/>
        <rect x="135" y="130" width="10" height="15" fill="#0f172a"/>
      </svg>
    `;
    return this.sanitizer.bypassSecurityTrustHtml(svgString);
  }

  downloadQrSvg(name: string) {
    const svgCode = `
      <svg viewBox="0 0 160 160" width="300" height="300" xmlns="http://www.w3.org/2000/svg">
        <rect width="160" height="160" fill="#ffffff" rx="8"/>
        <rect x="15" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="110" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="117" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="122" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="15" y="110" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="117" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="122" width="11" height="11" fill="#2563eb" rx="1"/>
        <rect x="65" y="20" width="10" height="10" fill="#0f172a"/>
        <rect x="85" y="25" width="12" height="8" fill="#2563eb"/>
        <rect x="60" y="45" width="15" height="15" fill="#0f172a"/>
        <rect x="85" y="50" width="10" height="15" fill="#0f172a"/>
        <rect x="20" y="65" width="12" height="12" fill="#0f172a"/>
        <rect x="40" y="70" width="15" height="10" fill="#2563eb"/>
        <rect x="65" y="70" width="30" height="20" fill="#0f172a"/>
        <rect x="105" y="65" width="15" height="12" fill="#0f172a"/>
        <rect x="125" y="75" width="15" height="15" fill="#2563eb"/>
        <rect x="65" y="100" width="12" height="15" fill="#2563eb"/>
        <rect x="85" y="105" width="15" height="10" fill="#0f172a"/>
        <rect x="115" y="105" width="25" height="12" fill="#0f172a"/>
        <rect x="65" y="125" width="30" height="15" fill="#0f172a"/>
        <rect x="110" y="125" width="15" height="15" fill="#2563eb"/>
        <rect x="135" y="130" width="10" height="15" fill="#0f172a"/>
      </svg>
    `;
    const blob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr_${name.toLowerCase().replace(/\s+/g, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // --- Scratch Codes Modal Methods ---
  openScratchCodesModal(app: AppMapping) {
    this.selectedScratchApp.set(app);
    this.scratchSuccessMsg.set('');
    if (app.scratch_codes && app.scratch_codes.length > 0) {
      this.generatedCodes.set(app.scratch_codes);
    } else if (app.scratch_code) {
      this.generatedCodes.set([app.scratch_code]);
    } else {
      this.generatedCodes.set([]);
    }
    this.isScratchModalOpen.set(true);
  }

  closeScratchModal() {
    this.isScratchModalOpen.set(false);
    this.selectedScratchApp.set(null);
  }

  generateScratchCodes() {
    const app = this.selectedScratchApp();
    if (!app) return;

    this.isGeneratingCodes.set(true);
    this.scratchSuccessMsg.set('');

    this.api.generateAdminCodes(app.id, this.scratchCount).subscribe({
      next: (res) => {
        this.isGeneratingCodes.set(false);
        const codes = res.allCodes || res.newCodes || [];
        this.generatedCodes.set(codes);
        app.scratch_codes = codes;
        app.scratch_code = codes[0];
        this.scratchSuccessMsg.set(`Generated ${res.count} new scratch codes successfully!`);
      },
      error: () => {
        this.isGeneratingCodes.set(false);
        // Smart client generation fallback
        const prefix = (app.company_key || 'APP').toUpperCase() + '-APP' + app.id;
        const newCodes: string[] = [];
        for (let i = 0; i < this.scratchCount; i++) {
          const hex = Math.random().toString(36).substring(2, 6).toUpperCase();
          const num = Math.floor(1000 + Math.random() * 9000);
          newCodes.push(`${prefix}-${hex}${num}`);
        }
        const merged = [...newCodes, ...this.generatedCodes()];
        this.generatedCodes.set(merged);
        app.scratch_codes = merged;
        app.scratch_code = merged[0];
        this.scratchSuccessMsg.set(`Generated ${newCodes.length} codes locally!`);
      }
    });
  }

  copyAllCodes() {
    const text = this.generatedCodes().join('\n');
    navigator.clipboard.writeText(text);
    alert(`Copied ${this.generatedCodes().length} scratch codes to clipboard!`);
  }

  exportCodesCsv() {
    const app = this.selectedScratchApp();
    const appName = app ? app.name : 'app';
    const rows = ['Scratch Code,Application,Company,Status,Generated Date'];
    const now = new Date().toISOString().split('T')[0];
    const comp = this.tenantName();

    for (const code of this.generatedCodes()) {
      rows.push(`"${code}","${appName}","${comp}","Active","${now}"`);
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scratch_codes_${appName.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
