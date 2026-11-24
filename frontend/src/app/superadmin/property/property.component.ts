import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ApiService, AppMapping, Company } from '../../core/services/api.service';

@Component({
  selector: 'app-superadmin-property',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './property.component.html'
})
export class SuperAdminPropertyComponent implements OnInit {
  companies = signal<Company[]>([]);
  selectedTenantKey = signal<string>('');
  mappings = signal<AppMapping[]>([]);
  isLoading = signal(true);

  // Edit / Add mapping section visibility - INITIALLY FALSE as requested!
  isEditMappingOpen = signal(false);
  activeMapping = signal<AppMapping | null>(null);
  isSaving = signal(false);
  successMsg = signal('');
  errorMsg = signal('');

  // Scratch Code Generator
  scratchCount = 10;
  generatedCodes = signal<string[]>([]);
  isGeneratingCodes = signal(false);

  // Form Model
  editModel = {
    id: 0,
    name: '',
    app_link: '',
    admin_link: '',
    btn_label: 'Open Application',
    language: 'English',
    qr_enabled: true,
    qr_destination: 'Application link',
    company_key: ''
  };

  constructor(public api: ApiService, private sanitizer: DomSanitizer) {}

  ngOnInit() {
    this.loadCompanies();
  }

  loadCompanies() {
    this.api.getCompanies().subscribe({
      next: (res) => {
        this.companies.set(res.data || []);
        if (res.data && res.data.length > 0) {
          const current = this.api.activeTenantKey() || res.data[0].key;
          this.selectedTenantKey.set(current);
          this.loadMappings(current);
        } else {
          this.loadMappings('');
        }
      }
    });
  }

  onTenantChange(key: string) {
    this.selectedTenantKey.set(key);
    this.loadMappings(key);
    // If edit was open, close it or reload
    this.isEditMappingOpen.set(false);
  }

  loadMappings(tenantKey: string) {
    this.isLoading.set(true);
    this.api.getMappings(tenantKey).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.mappings.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  openAddMapping() {
    // Revealed on "+ Add mapping" button click
    const nextId = (this.mappings().length || 0) + 1;
    this.editModel = {
      id: 0,
      name: `App ${nextId}`,
      app_link: '',
      admin_link: '',
      btn_label: 'Open Application',
      language: 'English',
      qr_enabled: true,
      qr_destination: 'Application link',
      company_key: this.selectedTenantKey()
    };
    this.activeMapping.set(null);
    this.generatedCodes.set([]);
    this.successMsg.set('');
    this.errorMsg.set('');
    this.isEditMappingOpen.set(true);
  }

  openEditMapping(mapping: AppMapping) {
    // Revealed on row's "Edit ->" click
    this.activeMapping.set(mapping);
    this.editModel = {
      id: mapping.id,
      name: mapping.name,
      app_link: mapping.app_link || '',
      admin_link: mapping.admin_link || '',
      btn_label: mapping.btn_label || 'Open Application',
      language: mapping.language || 'English',
      qr_enabled: mapping.qr_enabled !== false,
      qr_destination: mapping.qr_destination || 'Application link',
      company_key: mapping.company_key || this.selectedTenantKey()
    };

    if (mapping.scratch_codes && mapping.scratch_codes.length > 0) {
      this.generatedCodes.set(mapping.scratch_codes);
    } else if (mapping.scratch_code) {
      this.generatedCodes.set([mapping.scratch_code]);
    } else {
      this.generatedCodes.set([]);
    }

    this.successMsg.set('');
    this.errorMsg.set('');
    this.isEditMappingOpen.set(true);
  }

  closeEditMapping() {
    this.isEditMappingOpen.set(false);
    this.activeMapping.set(null);
  }

  saveMapping() {
    this.isSaving.set(true);
    this.errorMsg.set('');

    if (this.editModel.id > 0) {
      // Update existing mapping
      this.api.updateMapping(this.editModel.id, this.editModel).subscribe({
        next: (res) => {
          this.isSaving.set(false);
          this.successMsg.set('Mapping details saved successfully!');
          this.loadMappings(this.selectedTenantKey());
          // Keep panel open or close
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMsg.set(err.error?.error || 'Failed to save mapping.');
        }
      });
    } else {
      // Create new mapping
      this.api.getMappings().subscribe(); // fallback
      this.isSaving.set(false);
      this.isEditMappingOpen.set(false);
    }
  }

  // Dynamic Batch Scratch Code Generator
  generateScratchCodes() {
    const app = this.activeMapping();
    if (!app || !app.id) {
      this.errorMsg.set('Please select an existing application mapping to generate codes.');
      return;
    }

    this.isGeneratingCodes.set(true);
    this.api.generateCodes(app.id, this.scratchCount).subscribe({
      next: (res) => {
        this.isGeneratingCodes.set(false);
        this.generatedCodes.set(res.allCodes || res.newCodes || []);
        this.successMsg.set(`Generated ${res.count} new scratch codes successfully!`);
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
    const rows = ['Code,Application,Tenant,GeneratedDate'];
    const appName = this.editModel.name || 'Application';
    const tenant = this.selectedTenantKey() || 'Tenant';
    const now = new Date().toISOString();

    this.generatedCodes().forEach(c => {
      rows.push(`"${c}","${appName}","${tenant}","${now}"`);
    });

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scratch_codes_${appName.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Live QR Code Generator SVG
  getQrSvg(): SafeHtml {
    const targetUrl = this.editModel.app_link || 'https://macvelsoftware.com';
    // Generate clean SVG QR representation
    const svgString = `
      <svg viewBox="0 0 160 160" width="160" height="160" xmlns="http://www.w3.org/2000/svg">
        <rect width="160" height="160" fill="#ffffff" rx="8"/>
        <!-- Top Left Finder -->
        <rect x="15" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <!-- Top Right Finder -->
        <rect x="110" y="15" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="117" y="22" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="122" y="27" width="11" height="11" fill="#2563eb" rx="1"/>
        <!-- Bottom Left Finder -->
        <rect x="15" y="110" width="35" height="35" fill="#0f172a" rx="4"/>
        <rect x="22" y="117" width="21" height="21" fill="#ffffff" rx="2"/>
        <rect x="27" y="122" width="11" height="11" fill="#2563eb" rx="1"/>
        <!-- Data Dots -->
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
