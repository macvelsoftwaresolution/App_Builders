import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface Company {
  id: string;
  key: string;
  name: string;
  domain?: string;
  email?: string;
  phone?: string;
  username?: string;
  password?: string;
  location?: string;
  admin?: string;
  approval?: string;
  policy?: string;
  apps?: any;
  ticketsCount?: number;
  stats?: {
    purchasedApps: number;
    totalUsers: number;
    activeUsers: number;
    userMonthChange: string;
    activeTeamPercentage: string;
  };
}

export interface AppMapping {
  id: number;
  company_key?: string;
  num: string;
  name: string;
  users_count: number;
  status: string;
  desc?: string;
  app_link?: string;
  admin_link?: string;
  btn_label: string;
  content_editable: boolean;
  purchase_status: string;
  owner?: string;
  scratch_code?: string;
  scratch_codes?: string[];
  qr_enabled: boolean;
  qr_destination?: string;
  language?: string;
  custom_qr_image?: string;
  /** Where App Builders reads this app's own users from (see AppUserSync on the backend). */
  api_url?: string | null;
  /** The integration key itself never comes back from the server. */
  has_api_key?: boolean;
  last_synced_at?: string | null;
  last_sync_error?: string | null;
}

export interface AppUserSyncResult {
  success: boolean;
  error?: string;
  stats?: { total: number; created: number; linked: number; updated: number; skipped: number };
  data?: AppMapping;
}

export interface TenantUser {
  id: string;
  company_key: string;
  name: string;
  email: string;
  app_access: string;
  status: string;
}

export interface PlatformUser extends TenantUser {
  company_name: string;
  phone?: string;
  role?: string;
  department?: string;
  notes?: string;
  /** 'App' = signed in to an app with a scratch code; 'Admin' = added in the portal. */
  source?: 'App' | 'Admin';
  last_login_at?: string | null;
  last_app?: string | null;
  login_count?: number;
  created_at?: string;
  /** Only when the list is filtered to one app (?app=): their code, logins and last login in THAT app. */
  app_code?: string | null;
  app_login_count?: number;
  app_last_login?: string | null;
}

/** Users and logins per app (Dashboard app cards, Users page App filter). */
export interface AppUserStats {
  id: number;
  name: string;
  company_key: string;
  company_name: string;
  users: number;
  logins: number;
  last_login: string | null;
  /** The app's own users can be synced in (API URL + integration key are set). */
  connected?: boolean;
  last_synced_at?: string | null;
}

export interface AppLoginResponse {
  success: boolean;
  error?: string;
  user: { id: string; name: string; email: string };
  company: { key: string; name: string };
  app: { id: number; name: string; app_link?: string };
}

export interface PlatformUsersResponse {
  success: boolean;
  data: PlatformUser[];
  total: number;
  summary: { total: number; active: number; invited: number; companies: number };
}

export interface HelpBook {
  id: number;
  name: string;
  company_key?: string;
  printed_codes: number;
  reserve_total: number;
  reserve_available: number;
  reserve_issued: number;
}

export interface ReserveCode {
  id: number;
  code: string;
  status: 'Available' | 'Issued';
  help_ticket_id?: string;
  issued_to?: string;
  issued_at?: string;
  created_at: string;
}

export interface HelpTicket {
  id: string;
  mapping_id: number;
  book_name: string;
  company_key?: string;
  customer_name: string;
  phone?: string;
  email?: string;
  issue_type: string;
  damaged_code?: string;
  description?: string;
  status: 'Open' | 'Resolved' | 'Closed';
  replacement_code?: string;
  resolved_at?: string;
  created_at: string;
}

export interface NewHelpTicket {
  mapping_id: number | null;
  customer_name: string;
  phone: string;
  email: string;
  issue_type: string;
  damaged_code: string;
  description: string;
  issue_now: boolean;
}

export interface HelpTicketsResponse {
  success: boolean;
  data: HelpTicket[];
  summary: { open: number; resolved: number; total: number };
}

export interface PlatformProfile {
  id?: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  display_language: string;
  time_zone: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly baseUrl = 'http://localhost:8000/api';

  public activeTenantKey = signal<string>(localStorage.getItem('active_tenant') || '');
  public activeTenantName = signal<string>(localStorage.getItem('active_tenant_name') || 'Select Tenant');
  public isSuperadminLoggedIn = signal<boolean>(localStorage.getItem('superadmin_auth') === 'true');
  public isAdminLoggedIn = signal<boolean>(localStorage.getItem('admin_auth') === 'true');
  public currentSuperadmin = signal<PlatformProfile | null>((() => {
    try {
      const stored = localStorage.getItem('superadmin_profile');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })());
  public currentAdminUser = signal<any>((() => {
    try {
      const u = localStorage.getItem('admin_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  })());

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    const tenant = this.activeTenantKey();
    if (tenant) {
      headers = headers.set('X-Tenant-Key', tenant);
    }
    return headers;
  }

  public setTenant(key: string, name: string) {
    this.activeTenantKey.set(key);
    this.activeTenantName.set(name);
    localStorage.setItem('active_tenant', key);
    localStorage.setItem('active_tenant_name', name);
  }

  // Auth
  public login(credentials: { email?: string; username?: string; password?: string; role?: string; tenant?: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/auth/login`, credentials, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res.success && res.role === 'superadmin') {
          this.isSuperadminLoggedIn.set(true);
          localStorage.setItem('superadmin_auth', 'true');
          if (res.user) {
            this.currentSuperadmin.set(res.user);
          }
        } else if (res.success && res.role === 'admin') {
          this.isAdminLoggedIn.set(true);
          localStorage.setItem('admin_auth', 'true');
          if (res.tenant) {
            this.setTenant(res.tenant, res.tenantName || res.user?.organization || res.tenant);
          }
          if (res.user) {
            this.currentAdminUser.set(res.user);
            try { localStorage.setItem('admin_user', JSON.stringify(res.user)); } catch (e) {}
          }
        }
      })
    );
  }

  public logoutSuperadmin() {
    this.isSuperadminLoggedIn.set(false);
    this.currentSuperadmin.set(null);
    localStorage.removeItem('superadmin_auth');
  }

  public logoutAdmin() {
    this.isAdminLoggedIn.set(false);
    this.currentAdminUser.set(null);
    localStorage.removeItem('admin_auth');
    localStorage.removeItem('admin_user');
  }

  // Companies (Super Admin)
  public getCompanies(): Observable<{ success: boolean; data: Company[] }> {
    return this.http.get<{ success: boolean; data: Company[] }>(`${this.baseUrl}/companies`);
  }

  public getCompany(key: string): Observable<{ success: boolean; data: Company }> {
    return this.http.get<{ success: boolean; data: Company }>(`${this.baseUrl}/companies/${key}`);
  }

  public createCompany(payload: any): Observable<{ success: boolean; data: Company }> {
    return this.http.post<{ success: boolean; data: Company }>(`${this.baseUrl}/companies`, payload);
  }

  public updateCompany(key: string, payload: any): Observable<{ success: boolean; data: Company }> {
    return this.http.put<{ success: boolean; data: Company }>(`${this.baseUrl}/companies/${key}`, payload);
  }

  public deleteCompany(key: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/companies/${key}`);
  }

  // Mappings (Super Admin)
  public getMappings(tenant?: string): Observable<{ success: boolean; data: AppMapping[] }> {
    const url = tenant ? `${this.baseUrl}/superadmin/mappings?tenant=${tenant}` : `${this.baseUrl}/superadmin/mappings`;
    return this.http.get<{ success: boolean; data: AppMapping[] }>(url, { headers: this.getHeaders() });
  }

  public getMapping(id: number): Observable<{ success: boolean; data: AppMapping; codes: string[] }> {
    return this.http.get<{ success: boolean; data: AppMapping; codes: string[] }>(`${this.baseUrl}/superadmin/mappings/${id}`, { headers: this.getHeaders() });
  }

  public createMapping(payload: any): Observable<{ success: boolean; data: AppMapping }> {
    return this.http.post<{ success: boolean; data: AppMapping }>(`${this.baseUrl}/superadmin/mappings`, payload, { headers: this.getHeaders() });
  }

  public updateMapping(id: number, payload: any): Observable<{ success: boolean; data: AppMapping }> {
    return this.http.put<{ success: boolean; data: AppMapping }>(`${this.baseUrl}/superadmin/mappings/${id}`, payload, { headers: this.getHeaders() });
  }

  public deleteMapping(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/superadmin/mappings/${id}`, { headers: this.getHeaders() });
  }

  public generateCodes(id: number, count: number, prefix?: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/superadmin/mappings/${id}/generate-codes`, { count, prefix }, { headers: this.getHeaders() });
  }

  /** Super Admin: pull one app's users into its company now. */
  public syncMappingUsers(id: number): Observable<AppUserSyncResult> {
    return this.http.post<AppUserSyncResult>(`${this.baseUrl}/superadmin/mappings/${id}/sync-users`, {}, { headers: this.getHeaders() });
  }

  // Users (Super Admin, across all companies)
  public getPlatformUsers(filters: { search?: string; status?: string; company?: string; app?: number | null } = {}): Observable<PlatformUsersResponse> {
    const params: string[] = [];
    if (filters.search) params.push(`search=${encodeURIComponent(filters.search)}`);
    if (filters.status) params.push(`status=${encodeURIComponent(filters.status)}`);
    if (filters.company) params.push(`company=${encodeURIComponent(filters.company)}`);
    if (filters.app) params.push(`app=${filters.app}`);
    const url = `${this.baseUrl}/superadmin/users${params.length ? '?' + params.join('&') : ''}`;
    return this.http.get<PlatformUsersResponse>(url);
  }

  public getAppUserStats(company?: string): Observable<{ success: boolean; data: AppUserStats[] }> {
    const q = company && company !== 'all' ? `?company=${encodeURIComponent(company)}` : '';
    return this.http.get<{ success: boolean; data: AppUserStats[] }>(`${this.baseUrl}/superadmin/users/app-stats${q}`);
  }

  /** Public: a reader signs in to an app with their book's scratch code. */
  public appLogin(payload: { scratch_code: string; name: string; email: string; phone?: string }): Observable<AppLoginResponse> {
    return this.http.post<AppLoginResponse>(`${this.baseUrl}/app/login`, payload);
  }

  public getPlatformUser(id: string): Observable<{ success: boolean; data: PlatformUser }> {
    return this.http.get<{ success: boolean; data: PlatformUser }>(`${this.baseUrl}/superadmin/users/${encodeURIComponent(id)}`);
  }

  /** Apps mapped to one company (sends only that company's key, not the active tenant). */
  public getCompanyApps(companyKey: string): Observable<{ success: boolean; data: AppMapping[] }> {
    const headers = new HttpHeaders({ 'X-Tenant-Key': companyKey });
    return this.http.get<{ success: boolean; data: AppMapping[] }>(`${this.baseUrl}/superadmin/mappings`, { headers });
  }

  public createPlatformUser(payload: Partial<PlatformUser>): Observable<{ success: boolean; data: TenantUser }> {
    return this.http.post<{ success: boolean; data: TenantUser }>(`${this.baseUrl}/superadmin/users`, payload);
  }

  public updatePlatformUser(id: string, payload: Partial<PlatformUser>): Observable<{ success: boolean; data: TenantUser }> {
    return this.http.put<{ success: boolean; data: TenantUser }>(`${this.baseUrl}/superadmin/users/${id}`, payload);
  }

  public deletePlatformUser(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/superadmin/users/${id}`);
  }

  // Contact Help (Super Admin): reserve codes & damaged-book requests
  public getHelpBooks(company?: string): Observable<{ success: boolean; data: HelpBook[]; issueTypes: string[] }> {
    const q = company ? `?company=${encodeURIComponent(company)}` : '';
    return this.http.get<{ success: boolean; data: HelpBook[]; issueTypes: string[] }>(`${this.baseUrl}/superadmin/help/books${q}`);
  }

  public getReserveCodes(bookId: number): Observable<{ success: boolean; data: ReserveCode[] }> {
    return this.http.get<{ success: boolean; data: ReserveCode[] }>(`${this.baseUrl}/superadmin/help/books/${bookId}/reserve`);
  }

  public generateReserveCodes(bookId: number, count: number, prefix?: string): Observable<{ success: boolean; count: number; codes: string[] }> {
    return this.http.post<{ success: boolean; count: number; codes: string[] }>(`${this.baseUrl}/superadmin/help/books/${bookId}/reserve`, { count, prefix: prefix || null });
  }

  public deleteSpareCodes(bookId: number): Observable<{ success: boolean; deleted: number; kept: number }> {
    return this.http.delete<{ success: boolean; deleted: number; kept: number }>(`${this.baseUrl}/superadmin/help/books/${bookId}/reserve`);
  }

  public markReserveCode(codeId: number, given: boolean, issuedTo?: string): Observable<{ success: boolean; data: ReserveCode }> {
    return this.http.put<{ success: boolean; data: ReserveCode }>(`${this.baseUrl}/superadmin/help/reserve/${codeId}`, { given, issued_to: issuedTo || null });
  }

  public getHelpTickets(filters: { status?: string; search?: string; company?: string } = {}): Observable<HelpTicketsResponse> {
    const params: string[] = [];
    if (filters.company) params.push(`company=${encodeURIComponent(filters.company)}`);
    if (filters.status) params.push(`status=${encodeURIComponent(filters.status)}`);
    if (filters.search) params.push(`search=${encodeURIComponent(filters.search)}`);
    return this.http.get<HelpTicketsResponse>(`${this.baseUrl}/superadmin/help/tickets${params.length ? '?' + params.join('&') : ''}`);
  }

  public createHelpTicket(payload: NewHelpTicket): Observable<{ success: boolean; data: HelpTicket; warning?: string }> {
    return this.http.post<{ success: boolean; data: HelpTicket; warning?: string }>(`${this.baseUrl}/superadmin/help/tickets`, payload);
  }

  public issueReplacementCode(ticketId: string): Observable<{ success: boolean; data: HelpTicket }> {
    return this.http.post<{ success: boolean; data: HelpTicket }>(`${this.baseUrl}/superadmin/help/tickets/${encodeURIComponent(ticketId)}/issue`, {});
  }

  public setHelpTicketStatus(ticketId: string, status: 'Open' | 'Closed'): Observable<{ success: boolean; data: HelpTicket }> {
    return this.http.put<{ success: boolean; data: HelpTicket }>(`${this.baseUrl}/superadmin/help/tickets/${encodeURIComponent(ticketId)}`, { status });
  }

  // Profile (Super Admin)
  public getSuperadminProfile(): Observable<{ success: boolean; data: PlatformProfile }> {
    return this.http.get<{ success: boolean; data: PlatformProfile }>(`${this.baseUrl}/superadmin/profile`).pipe(
      tap(res => {
        if (res && res.data) {
          this.currentSuperadmin.set(res.data);
          try { localStorage.setItem('superadmin_profile', JSON.stringify(res.data)); } catch (e) {}
        }
      })
    );
  }

  public updateSuperadminProfile(payload: any): Observable<{ success: boolean; data: PlatformProfile }> {
    return this.http.put<{ success: boolean; data: PlatformProfile }>(`${this.baseUrl}/superadmin/profile`, payload).pipe(
      tap(res => {
        if (res && res.data) {
          this.currentSuperadmin.set(res.data);
          try { localStorage.setItem('superadmin_profile', JSON.stringify(res.data)); } catch (e) {}
        }
      })
    );
  }

  // Admin Dashboard (Company Admin)
  public getAdminDashboard(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/admin/dashboard`, { headers: this.getHeaders() });
  }

  public getAdminApps(): Observable<{ success: boolean; data: AppMapping[] }> {
    return this.http.get<{ success: boolean; data: AppMapping[] }>(`${this.baseUrl}/admin/apps`, { headers: this.getHeaders() });
  }

  public updateApp(id: number, payload: any): Observable<{ success: boolean; data: AppMapping }> {
    return this.http.put<{ success: boolean; data: AppMapping }>(`${this.baseUrl}/admin/apps/${id}`, payload, { headers: this.getHeaders() });
  }

  public generateAdminCodes(id: number, count: number, prefix?: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/admin/apps/${id}/generate-codes`, { count, prefix }, { headers: this.getHeaders() });
  }

  /** Company Admin: pull one app's users into the company now. */
  public syncAdminAppUsers(id: number): Observable<AppUserSyncResult> {
    return this.http.post<AppUserSyncResult>(`${this.baseUrl}/admin/apps/${id}/sync-users`, {}, { headers: this.getHeaders() });
  }

  // Admin Users (Company Admin)
  public getAdminUsers(search?: string, status?: string): Observable<{ success: boolean; data: TenantUser[]; total: number }> {
    let url = `${this.baseUrl}/admin/users`;
    const params: string[] = [];
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    if (status) params.push(`status=${encodeURIComponent(status)}`);
    if (params.length) url += `?${params.join('&')}`;

    return this.http.get<{ success: boolean; data: TenantUser[]; total: number }>(url, { headers: this.getHeaders() });
  }

  public getTenantUser(id: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/admin/users/${id}`, { headers: this.getHeaders() });
  }

  public createTenantUser(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/admin/users`, payload, { headers: this.getHeaders() });
  }

  public updateTenantUser(id: string, payload: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/admin/users/${id}`, payload, { headers: this.getHeaders() });
  }

  public deleteTenantUser(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/admin/users/${id}`, { headers: this.getHeaders() });
  }

  // Admin Profile
  public getAdminProfile(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/admin/profile`, { headers: this.getHeaders() });
  }

  public updateAdminProfile(payload: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/admin/profile`, payload, { headers: this.getHeaders() });
  }
}
