import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ApiService, AppMapping, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-mapping-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './mapping-form.component.html'
})
export class SuperAdminMappingFormComponent implements OnInit {
  isEditMode = signal(false);
  mappingId = signal<number>(0);
  companies = signal<Company[]>([]);
  isLoading = signal(false);
  isSaving = signal(false);
  successMsg = signal('');
  errorMsg = signal('');

  // Scratch Code Generator
  scratchCount = 10;
  generatedCodes = signal<string[]>([]);
  isGeneratingCodes = signal(false);

  // App users connection (sync state comes from the server)
  hasApiKey = signal(false);
  lastSyncedAt = signal<string | null>(null);
  lastSyncError = signal<string | null>(null);
  usersCount = signal(0);
  isSyncing = signal(false);

  // Form Model
  editModel = {
    id: 0,
    name: 'App 1',
    app_link: '',
    admin_link: '',
    btn_label: 'Open Application',
    language: 'English',
    qr_enabled: true,
    qr_destination: 'Application link',
    company_key: '',
    custom_qr_image: '',
    api_url: '',
    api_key: '' // only sent when typed; an empty value keeps the saved key
  };

  constructor(
    public api: ApiService,
    private router: Router,
    private route: ActivatedRoute,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
      }
    });

    this.route.params.subscribe(params => {
      const id = params['id'];
      if (id) {
        this.isEditMode.set(true);
        this.mappingId.set(+id);
        this.loadMappingDetails(+id);
      } else {
        this.isEditMode.set(false);
        const presetTenant = this.route.snapshot.queryParamMap.get('tenant') || this.api.activeTenantKey() || '';
        this.editModel = {
          id: 0,
          name: 'New App',
          app_link: '',
          admin_link: '',
          btn_label: 'Open Application',
          language: 'English',
          qr_enabled: true,
          qr_destination: 'Application link',
          company_key: presetTenant,
          custom_qr_image: '',
          api_url: '',
          api_key: ''
        };
      }
    });
  }

  loadMappingDetails(id: number) {
    this.isLoading.set(true);
    this.api.getMapping(id).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.data) {
          const d = res.data;
          this.editModel = {
            id: d.id,
            name: d.name,
            app_link: d.app_link || '',
            admin_link: d.admin_link || '',
            btn_label: d.btn_label || 'Open Application',
            language: d.language || 'English',
            qr_enabled: d.qr_enabled !== false,
            qr_destination: d.qr_destination || 'Application link',
            company_key: d.company_key || '',
            custom_qr_image: d.custom_qr_image || '',
            api_url: d.api_url || '',
            api_key: ''
          };
          this.setSyncState(d);
          if (res.codes && res.codes.length > 0) {
            this.generatedCodes.set(res.codes);
          } else if (d.scratch_code) {
            this.generatedCodes.set([d.scratch_code]);
          }
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  saveMapping() {
    this.isSaving.set(true);
    this.errorMsg.set('');

    if (this.isEditMode() && this.mappingId() > 0) {
      this.api.updateMapping(this.mappingId(), this.editModel).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMsg.set('Mapping details saved successfully!');
          setTimeout(() => {
            this.router.navigate(['/superadmin/property']);
          }, 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMsg.set(err.error?.error || 'Failed to save mapping.');
        }
      });
    } else {
      this.api.createMapping(this.editModel).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMsg.set('New application mapping created successfully!');
          setTimeout(() => {
            this.router.navigate(['/superadmin/property']);
          }, 600);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMsg.set(err.error?.error || 'Failed to create mapping.');
        }
      });
    }
  }

  private setSyncState(d: AppMapping) {
    this.hasApiKey.set(!!d.has_api_key);
    this.lastSyncedAt.set(d.last_synced_at || null);
    this.lastSyncError.set(d.last_sync_error || null);
    this.usersCount.set(d.users_count || 0);
  }

  /** Saves the connection first (so a newly typed URL/key is used), then pulls the app's users. */
  syncUsers() {
    const id = this.mappingId();
    if (!id) return;
    this.isSyncing.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');

    const { api_url, api_key } = this.editModel;
    this.api.updateMapping(id, { api_url, api_key }).subscribe({
      next: (saved) => {
        this.editModel.api_key = '';
        if (saved.data) this.setSyncState(saved.data);
        this.api.syncMappingUsers(id).subscribe({
          next: (res) => {
            this.isSyncing.set(false);
            if (res.data) this.setSyncState(res.data);
            const s = res.stats;
            this.successMsg.set(s
              ? `Synced ${s.total} app users: ${s.created} new, ${s.linked} matched existing users.`
              : 'Users synced.');
          },
          error: (err) => {
            this.isSyncing.set(false);
            this.lastSyncError.set(err.error?.error || 'Sync failed.');
            this.errorMsg.set(err.error?.error || 'Failed to sync app users.');
          }
        });
      },
      error: (err) => {
        this.isSyncing.set(false);
        this.errorMsg.set(err.error?.error || 'Failed to save the app connection.');
      }
    });
  }

  generateScratchCodes() {
    const id = this.mappingId();
    if (!id) {
      this.errorMsg.set('Please select or save mapping before generating batch codes.');
      return;
    }

    this.isGeneratingCodes.set(true);
    this.api.generateCodes(id, this.scratchCount).subscribe({
      next: (res) => {
        this.isGeneratingCodes.set(false);
        this.generatedCodes.set(res.allCodes || res.newCodes || []);
        this.successMsg.set(`Generated ${res.count} scratch codes successfully!`);
      },
      error: (err) => {
        this.isGeneratingCodes.set(false);
        this.errorMsg.set(err.error?.error || 'Failed to generate scratch codes.');
      }
    });
  }

  copyAllCodes() {
    const text = this.generatedCodes().join('\n');
    navigator.clipboard.writeText(text);
    alert(`Copied ${this.generatedCodes().length} scratch codes to clipboard!`);
  }

  exportCodesCsv() {
    const appName = this.editModel.name || 'app';
    const rows = ['Scratch Code,Application,Status,Generated Date'];
    const now = new Date().toISOString().split('T')[0];

    for (const code of this.generatedCodes()) {
      rows.push(`"${code}","${appName}","Active","${now}"`);
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scratch_codes_${appName.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // QR Upload Handler
  onQrFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        this.errorMsg.set('Please select a valid image file (PNG, JPG, SVG, WebP).');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.errorMsg.set('QR code image size must be less than 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.editModel.custom_qr_image = reader.result as string;
        this.successMsg.set('Custom QR Code uploaded successfully! Click "Save mapping details" to apply.');
        this.errorMsg.set('');
      };
      reader.readAsDataURL(file);
    }
  }

  removeCustomQr() {
    this.editModel.custom_qr_image = '';
    this.successMsg.set('Custom QR removed. Default live QR code restored.');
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

  downloadQr() {
    if (this.editModel.custom_qr_image) {
      const a = document.createElement('a');
      a.href = this.editModel.custom_qr_image;
      a.download = `qr_${this.editModel.name.toLowerCase().replace(/\s+/g, '_')}.png`;
      a.click();
    } else {
      this.downloadQrSvg();
    }
  }

  downloadQrSvg() {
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
    a.download = `qr_${this.editModel.name.toLowerCase().replace(/\s+/g, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
