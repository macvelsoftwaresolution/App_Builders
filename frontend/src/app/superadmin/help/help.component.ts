import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, HelpBook, HelpTicket, NewHelpTicket, ReserveCode } from '../../core/services/api.service';
import { CompanyScope, companyScope } from '../../core/services/company-scope';

type Tab = 'requests' | 'reserve';

/** Below this many spare codes, a book is flagged as running low. */
const LOW_STOCK = 10;

@Component({
  selector: 'app-superadmin-help',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './help.component.html'
})
export class SuperAdminHelpComponent implements OnInit {
  readonly lowStock = LOW_STOCK;
  tab = signal<Tab>('requests');

  books = signal<HelpBook[]>([]);
  issueTypes = signal<string[]>([]);
  tickets = signal<HelpTicket[]>([]);
  summary = signal({ open: 0, resolved: 0, total: 0 });
  isLoading = signal(true);

  successMessage = signal('');
  errorMessage = signal('');

  // Help request filters
  statusFilter = 'all';
  searchQuery = '';
  private searchTimer?: ReturnType<typeof setTimeout>;

  // New request form
  isFormOpen = signal(false);
  isSaving = signal(false);
  formError = signal('');
  form: NewHelpTicket = this.blankForm();

  // Reserve codes
  generateCount: Record<number, number> = {};
  generatingId = signal<number | null>(null);
  deletingId = signal<number | null>(null);
  openCodesFor = signal<number | null>(null);
  codes = signal<ReserveCode[]>([]);
  codesLoading = signal(false);
  codeFilter = signal<'all' | 'Available' | 'Issued'>('all');
  codeSearch = signal('');
  markingCodeId = signal<number | null>(null);
  filteredCodes = computed(() => {
    const f = this.codeFilter();
    const q = this.codeSearch().trim().toUpperCase();
    return this.codes().filter(c => (f === 'all' || c.status === f) && (!q || c.code.includes(q)
      || (c.issued_to || '').toUpperCase().includes(q) || (c.help_ticket_id || '').includes(q)));
  });
  givenCount = computed(() => this.codes().filter(c => c.status === 'Issued').length);

  // Most recently issued code, shown prominently so it can be shared with the customer
  lastIssued = signal<HelpTicket | null>(null);
  busyTicketId = signal<string | null>(null);

  totalAvailable = computed(() => this.books().reduce((n, b) => n + b.reserve_available, 0));
  lowStockBooks = computed(() => this.books().filter(b => b.reserve_available < LOW_STOCK));

  readonly scope: CompanyScope;
  /** Company Admin: only their own books and requests. "__none__" matches nothing if no company is set. */
  private readonly companyFilter: string | undefined;

  constructor(private api: ApiService, route: ActivatedRoute) {
    this.scope = companyScope(route, api);
    this.companyFilter = this.scope.scoped ? (this.scope.companyKey || '__none__') : undefined;
  }

  ngOnInit() {
    this.loadBooks();
    this.loadTickets();
  }

  loadBooks() {
    this.api.getHelpBooks(this.companyFilter).subscribe({
      next: (res) => {
        this.books.set(res.data || []);
        this.issueTypes.set(res.issueTypes || []);
        for (const b of res.data || []) {
          if (!this.generateCount[b.id]) this.generateCount[b.id] = 100;
        }
      },
      error: () => this.errorMessage.set('Could not load books. Is the backend running?')
    });
  }

  loadTickets() {
    this.isLoading.set(true);
    this.api.getHelpTickets({ status: this.statusFilter, search: this.searchQuery.trim(), company: this.companyFilter }).subscribe({
      next: (res) => {
        this.tickets.set(res.data || []);
        if (res.summary) this.summary.set(res.summary);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Could not load help requests.');
      }
    });
  }

  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadTickets(), 300);
  }

  bookStock(id: number | null): HelpBook | undefined {
    return this.books().find(b => b.id === id);
  }

  // ---- New help request -------------------------------------------------

  openForm() {
    this.form = this.blankForm();
    this.formError.set('');
    this.isFormOpen.set(true);
  }

  saveTicket() {
    this.formError.set('');
    const f = this.form;
    if (!f.mapping_id) return this.formError.set('Select the book the customer bought.');
    if (!f.customer_name.trim()) return this.formError.set('Customer name is required.');
    if (!f.phone.trim() && !f.email.trim()) return this.formError.set('Enter a phone number or email so we can send the new code.');
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return this.formError.set('Email address is not valid.');

    this.isSaving.set(true);
    this.api.createHelpTicket({ ...f, customer_name: f.customer_name.trim(), phone: f.phone.trim(), email: f.email.trim() }).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        this.isFormOpen.set(false);
        if (res.data.replacement_code) {
          this.lastIssued.set(res.data);
          this.successMessage.set(`${res.data.id} created and replacement code issued.`);
        } else {
          this.successMessage.set(`${res.data.id} created.`);
        }
        if (res.warning) this.errorMessage.set(res.warning);
        this.refresh();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.formError.set(err?.error?.error || err?.error?.message || 'Could not save the request.');
      }
    });
  }

  // ---- Ticket actions ---------------------------------------------------

  issueCode(t: HelpTicket) {
    this.busyTicketId.set(t.id);
    this.clearMessages();
    this.api.issueReplacementCode(t.id).subscribe({
      next: (res) => {
        this.busyTicketId.set(null);
        this.lastIssued.set(res.data);
        this.successMessage.set(`Replacement code issued for ${t.id}.`);
        this.refresh();
      },
      error: (err) => {
        this.busyTicketId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not issue a code.');
      }
    });
  }

  setStatus(t: HelpTicket, status: 'Open' | 'Closed') {
    if (status === 'Closed' && !confirm(`Close ${t.id} without issuing a replacement code?`)) return;
    this.busyTicketId.set(t.id);
    this.api.setHelpTicketStatus(t.id, status).subscribe({
      next: () => {
        this.busyTicketId.set(null);
        this.loadTickets();
      },
      error: (err) => {
        this.busyTicketId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update the request.');
      }
    });
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text).then(
      () => this.successMessage.set(`Copied ${text}`),
      () => this.errorMessage.set('Copy failed. Select the code and copy it manually.')
    );
  }

  /** Ready-to-send message for the customer. */
  customerMessage(t: HelpTicket): string {
    return `Hello ${t.customer_name}, sorry about the trouble with your "${t.book_name}" book. `
      + `Your new scratch code is ${t.replacement_code}. Ref: ${t.id}.`;
  }

  // ---- Reserve codes ----------------------------------------------------

  generate(book: HelpBook) {
    const count = Math.floor(Number(this.generateCount[book.id]));
    if (!count || count < 1 || count > 1000) {
      this.errorMessage.set('Enter a number of codes between 1 and 1000.');
      return;
    }
    this.clearMessages();
    this.generatingId.set(book.id);
    this.api.generateReserveCodes(book.id, count).subscribe({
      next: (res) => {
        this.generatingId.set(null);
        this.successMessage.set(`${res.count} reserve codes generated for ${book.name}.`);
        this.loadBooks();
        if (this.openCodesFor() === book.id) this.loadCodes(book.id);
      },
      error: (err) => {
        this.generatingId.set(null);
        this.errorMessage.set(err?.error?.message || err?.error?.error || 'Could not generate codes.');
      }
    });
  }

  deleteSpares(book: HelpBook) {
    const keptNote = book.reserve_issued
      ? `\n\nThe ${book.reserve_issued} code(s) already given out will be kept.`
      : '';
    if (!confirm(`Delete ${book.reserve_available} unused spare codes for "${book.name}"?${keptNote}\n\nThis cannot be undone.`)) return;

    this.clearMessages();
    this.deletingId.set(book.id);
    this.api.deleteSpareCodes(book.id).subscribe({
      next: (res) => {
        this.deletingId.set(null);
        this.successMessage.set(`Deleted ${res.deleted} spare codes for ${book.name}.`
          + (res.kept ? ` Kept ${res.kept} given code(s).` : ''));
        this.loadBooks();
        if (this.openCodesFor() === book.id) {
          if (res.kept) this.loadCodes(book.id);
          else this.openCodesFor.set(null);
        }
      },
      error: (err) => {
        this.deletingId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not delete spare codes.');
      }
    });
  }

  toggleCodes(book: HelpBook) {
    if (this.openCodesFor() === book.id) {
      this.openCodesFor.set(null);
      return;
    }
    this.openCodesFor.set(book.id);
    this.codeFilter.set('all');
    this.codeSearch.set('');
    this.loadCodes(book.id);
  }

  /** Tick = this code has been handed to someone and must not be used again. */
  toggleGiven(c: ReserveCode, event: Event) {
    const checkbox = event.target as HTMLInputElement;
    const given = checkbox.checked;
    let issuedTo: string | undefined;

    if (given) {
      const who = prompt(`Mark ${c.code} as given?\n\nWho was it given to? (optional: name or phone)`, '');
      if (who === null) {
        checkbox.checked = false; // cancelled
        return;
      }
      issuedTo = who.trim();
    } else {
      if (c.help_ticket_id) {
        checkbox.checked = true;
        this.errorMessage.set(`${c.code} was issued for ${c.help_ticket_id} and can't be unmarked.`);
        return;
      }
      if (!confirm(`Unmark ${c.code}? It will become a spare code again and may be given to someone else.`)) {
        checkbox.checked = true;
        return;
      }
    }

    this.clearMessages();
    this.markingCodeId.set(c.id);
    this.api.markReserveCode(c.id, given, issuedTo).subscribe({
      next: (res) => {
        this.markingCodeId.set(null);
        this.codes.update(list => list.map(x => (x.id === c.id ? { ...x, ...res.data } : x)));
        const delta = given ? 1 : -1;
        this.books.update(list => list.map(b => b.id === this.openCodesFor()
          ? { ...b, reserve_available: b.reserve_available - delta, reserve_issued: b.reserve_issued + delta }
          : b));
        this.successMessage.set(given ? `${c.code} marked as given. It won't be issued again.` : `${c.code} is a spare code again.`);
        this.loadBooks();
      },
      error: (err) => {
        this.markingCodeId.set(null);
        checkbox.checked = !given;
        this.errorMessage.set(err?.error?.error || 'Could not update the code.');
        if (this.openCodesFor()) this.loadCodes(this.openCodesFor()!);
      }
    });
  }

  loadCodes(bookId: number) {
    this.codesLoading.set(true);
    this.api.getReserveCodes(bookId).subscribe({
      next: (res) => {
        this.codes.set(res.data || []);
        this.codesLoading.set(false);
      },
      error: () => this.codesLoading.set(false)
    });
  }

  downloadCsv(book: HelpBook) {
    const rows = [['Code', 'Status', 'Given to', 'Help request', 'Given at'],
      ...this.codes().map(c => [c.code, c.status === 'Issued' ? 'Given' : 'Spare', c.issued_to || '', c.help_ticket_id || '', c.issued_at || ''])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.name.replace(/[^\w-]+/g, '_')}_reserve_codes.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  statusBadge(status: string): string {
    if (status === 'Resolved') return 'badge-green';
    if (status === 'Closed') return 'badge-gray';
    return 'badge-yellow';
  }

  private refresh() {
    this.loadTickets();
    this.loadBooks();
    // Keep an open code list in sync, so a code just issued no longer shows as spare.
    const open = this.openCodesFor();
    if (open !== null) this.loadCodes(open);
  }

  private clearMessages() {
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  private blankForm(): NewHelpTicket {
    return {
      mapping_id: null,
      customer_name: '',
      phone: '',
      email: '',
      issue_type: 'Damaged book',
      damaged_code: '',
      description: '',
      issue_now: true
    };
  }
}
