import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap, tap, catchError, forkJoin, map } from 'rxjs';
import { IncomeService } from '../services/income.service';
import { ToastService } from '../../../core/services/toast.service';
import { PdfExportService } from '../../../core/services/pdf-export.service';
import { createListQuery } from '../../../core/services/list-query.controller';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ListToolbarComponent, SortOption } from '../../../shared/components/list-toolbar/list-toolbar.component';
import { BulkActionBarComponent } from '../../../shared/components/bulk-action-bar/bulk-action-bar.component';
import { BookmarkBtnComponent } from '../../../shared/components/bookmark-btn/bookmark-btn.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { TooltipDirective } from '../../../shared/directives/tooltip.directive';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Income, ListResult, ListSummary, PaginationMeta, INCOME_SOURCES, ConfirmDialogConfig } from '../../../shared/types/index';

const EMPTY: ListResult<Income> = {
  items: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 }, summary: { sum: 0, count: 0, avg: 0, min: 0, max: 0 },
};

@Component({
  selector: 'app-income-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule,
    SkeletonComponent, ConfirmDialogComponent,
    ListToolbarComponent, BulkActionBarComponent, BookmarkBtnComponent,
    SelectDropdownComponent, TooltipDirective,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    .il-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; overflow: hidden; }
    .il-banner-bg { position: absolute; inset: 0; border-radius: 1.5rem; overflow: hidden; z-index: 0; background: linear-gradient(135deg, #16A34A 0%, #047857 55%, #065F46 100%); }
    .il-banner-texture { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px); background-size: 22px 22px; pointer-events: none; }
    .il-banner-ring { position: absolute; border-radius: 50%; pointer-events: none; border: 1.5px solid rgba(255,255,255,0.13); }
    .il-banner-ring-1 { width: 300px; height: 300px; top: -80px; right: -80px; }
    .il-banner-ring-2 { width: 190px; height: 190px; top: -30px; right: -20px; }
    .il-banner-content { position: relative; z-index: 10; padding: 1.75rem 2rem; display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; }
    .il-banner-label { font-size: 0.625rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(255,255,255,0.65); margin-bottom: 0.5rem; display: block; }
    .il-banner-amount { font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 800; color: #fff; letter-spacing: -0.04em; line-height: 1; }
    .il-kpi-row { display: flex; align-items: center; gap: 0.625rem; margin-top: 0.875rem; flex-wrap: wrap; }
    .il-kpi { display: flex; align-items: center; gap: 0.375rem; padding: 0.3rem 0.75rem; border-radius: 99px; background: rgba(255,255,255,0.12); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.18); font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.9); }
    .il-row { position: relative; display: flex; align-items: center; gap: 0.875rem; padding: 0.875rem 1.25rem; border-top: 1px solid var(--color-border); transition: background 0.15s ease, padding-left 0.18s ease; }
    .il-row:first-child { border-top: none; }
    .il-row::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: #10B981; transform: scaleY(0); transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); border-radius: 0 2px 2px 0; }
    .il-row:hover { background: rgba(16,185,129,0.04); padding-left: 1.5rem; }
    .il-row:hover::before { transform: scaleY(1); }
    .il-row.sel { background: rgba(16,185,129,0.07); }
    .il-src-icon { width: 2.25rem; height: 2.25rem; border-radius: 0.75rem; background: rgba(16,185,129,0.1); display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .il-row:hover .il-src-icon { transform: scale(1.1) rotate(-4deg); }
    .il-amount { font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 800; letter-spacing: -0.025em; color: #10B981; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .il-row:hover .il-amount { transform: scale(1.04); }
    .il-right { display: flex; align-items: center; gap: 0.6rem; flex-shrink: 0; margin-left: auto; }
    .il-tray { display: flex; align-items: center; gap: 0.3rem; max-width: 0; overflow: hidden; opacity: 0; transition: max-width 0.34s cubic-bezier(0.22,1,0.36,1), opacity 0.22s ease; }
    .il-row:hover .il-tray { max-width: 12rem; opacity: 1; }
    .il-tray > * { transform: translateX(10px); opacity: 0; transition: transform 0.32s cubic-bezier(0.34,1.56,0.64,1), opacity 0.26s ease; }
    .il-row:hover .il-tray > * { transform: translateX(0); opacity: 1; }
    .il-row:hover .il-tray > *:nth-child(1) { transition-delay: 0.04s; }
    .il-row:hover .il-tray > *:nth-child(2) { transition-delay: 0.09s; }
    .il-row:hover .il-tray > *:nth-child(3) { transition-delay: 0.14s; }
    .il-row:hover .il-tray > *:nth-child(4) { transition-delay: 0.19s; }
    .il-action-btn { width: 1.95rem; height: 1.95rem; border-radius: 0.625rem; display: flex; align-items: center; justify-content: center; background: var(--color-surface-raised); border: 1px solid var(--color-border); color: var(--color-text-muted); cursor: pointer; text-decoration: none; transition: border-color 0.16s, color 0.16s, transform 0.16s cubic-bezier(0.34,1.56,0.64,1), background 0.16s; }
    .il-action-btn:hover { transform: translateY(-2px) scale(1.06); }
    .il-action-btn.edit:hover { border-color: rgba(16,185,129,0.4); color: #10B981; background: rgba(16,185,129,0.08); }
    .il-action-btn.delete:hover { border-color: rgba(239,68,68,0.4); color: #EF4444; background: rgba(239,68,68,0.08); }
    .il-export-btn { padding: 0.3rem 0.75rem; border-radius: 99px; border: 1.5px solid var(--color-border); background: transparent; font-size: 0.7rem; font-weight: 700; color: var(--color-text-secondary); cursor: pointer; transition: all 0.18s ease; }
    .il-export-btn:hover { background: var(--color-bg-secondary); border-color: rgba(16,185,129,0.3); }
    .il-export-pdf { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; border-color: transparent; }
    .il-add-btn { display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.5rem 1.25rem; border-radius: 2rem; background: linear-gradient(135deg, #10B981 0%, #00D4AA 100%); color: #fff; font-size: 0.875rem; font-weight: 700; text-decoration: none; border: none; box-shadow: 0 4px 16px rgba(16,185,129,0.3); transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1); }
    .il-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(16,185,129,0.4); }
    .il-mini { width: auto; padding: 0.5rem 0.625rem; font-size: 0.82rem; }
  `],
  template: `
    <div class="ft-page stagger">

      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #10B981;">Transactions</span>
          <h1 class="ft-page-title">Income</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">{{ summary().count }} entries · {{ lq.periodLabel() }}</p>
        </div>
        <a routerLink="/income/new" class="il-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Income
        </a>
      </div>

      <!-- Emerald totals banner (across all pages) -->
      <div class="il-banner-wrap">
        <div class="il-banner-bg">
          <div class="il-banner-texture"></div>
          <div class="il-banner-ring il-banner-ring-1"></div>
          <div class="il-banner-ring il-banner-ring-2"></div>
        </div>
        <div class="il-banner-content">
          <div>
            <span class="il-banner-label">Total Income · {{ lq.periodLabel() }}</span>
            <div class="il-banner-amount">+{{ summary().sum | currencyFormat }}</div>
            <div class="il-kpi-row">
              <span class="il-kpi">📊 {{ summary().count }} entries</span>
              <span class="il-kpi">⌀ {{ summary().avg | currencyFormat }}</span>
              <span class="il-kpi">⬆ {{ summary().max | currencyFormat }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="ft-card" style="padding:1rem;display:flex;flex-direction:column;gap:0.75rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <span style="font-size:0.75rem;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.07em;">Find &amp; filter</span>
          <div class="flex items-center gap-2">
            <button class="il-export-btn" (click)="exportCSV()" [disabled]="!summary().count">↓ CSV</button>
            <button class="il-export-btn il-export-pdf" (click)="exportPDF()" [disabled]="!summary().count">↓ PDF</button>
          </div>
        </div>
        <app-list-toolbar [lq]="lq" [sorts]="sorts" [accent]="accent" searchPlaceholder="Search title, notes, source, amount…">
          <div style="width:12rem;">
            <app-select-dropdown [accent]="accent" [options]="sourceOptions" placeholder="All sources"
              [ngModel]="lq.getFilter('source') ?? ''" (changed)="lq.setFilter('source', $event)" />
          </div>
          <div style="width:9.5rem;">
            <app-select-dropdown [accent]="accent" [options]="recurringOptions" placeholder="All types"
              [ngModel]="lq.getFilter('isRecurring') ?? ''" (changed)="lq.setFilter('isRecurring', $event)" />
          </div>
          <input type="number" class="ft-input il-mini" style="width:6.5rem;" placeholder="Min ₹"
                 [ngModel]="lq.getFilter('minAmount') ?? ''" (ngModelChange)="lq.setFilter('minAmount', $event)" aria-label="Minimum amount" />
          <input type="number" class="ft-input il-mini" style="width:6.5rem;" placeholder="Max ₹"
                 [ngModel]="lq.getFilter('maxAmount') ?? ''" (ngModelChange)="lq.setFilter('maxAmount', $event)" aria-label="Maximum amount" />
        </app-list-toolbar>
      </div>

      <!-- List -->
      @if (loading()) {
        <app-skeleton variant="table" />
      } @else if (incomes().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">💵</div>
            <p class="ft-empty-title">No income recorded</p>
            <p class="ft-empty-sub">{{ lq.hasActiveFilters() ? 'Try adjusting your filters or period' : 'Start tracking your earnings for ' + lq.periodLabel() }}</p>
            @if (!lq.hasActiveFilters()) { <a routerLink="/income/new" class="il-add-btn" style="margin-top: 0.5rem;">Add Income</a> }
            @else { <button class="btn btn-ghost btn-sm" style="margin-top:0.5rem;" (click)="lq.clearAll()">Clear filters</button> }
          </div>
        </div>
      } @else {
        <div style="display:flex;align-items:center;gap:0.625rem;padding:0 0.25rem;">
          <input type="checkbox" [checked]="allOnPageSelected()" (change)="toggleSelectAll()" aria-label="Select all on page" />
          <span style="font-size:0.78rem;color:var(--color-text-muted);">Showing {{ incomes().length }} of {{ pagination().total }} · sorted by {{ activeSortLabel() }} {{ lq.sortOrder() === 'asc' ? '↑' : '↓' }}</span>
        </div>

        <div class="ft-card" style="padding:0;overflow:hidden;">
          @for (income of incomes(); track income._id) {
            <div class="il-row" [class.sel]="selected().has(income._id)">
              <input type="checkbox" [checked]="selected().has(income._id)" (change)="toggleSelect(income._id)" aria-label="Select income" />
              <div class="il-src-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ income.title }}</span>
                  <span class="badge badge-green text-[10px] flex-shrink-0">{{ getSourceLabel(income.source) }}</span>
                  @if (income.isRecurring) { <span class="badge badge-blue text-[10px] flex-shrink-0">🔁 {{ income.recurringInterval }}</span> }
                  @if (income.countInTotals === false) { <span class="badge text-[10px] flex-shrink-0" style="background: rgba(107,114,128,0.12); color: #6B7280; border: 1px solid rgba(107,114,128,0.2);">Excluded</span> }
                </div>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="text-xs" style="color: var(--color-text-muted);">{{ income.transactionDate | dateFormat:'medium' }}</span>
                  @if (income.notes) { <span class="text-[10px]" style="color: var(--color-text-muted);">· {{ income.notes }}</span> }
                </div>
              </div>
              <div class="il-right">
                <div class="il-amount">+{{ income.amount | currencyFormat }}</div>
                <div class="il-tray">
                  <app-bookmark-btn [itemId]="income._id" itemType="income" [label]="income.title" [amount]="income.amount" [date]="income.transactionDate" />
                  <button (click)="duplicate(income)" class="il-action-btn edit" ftTip="Duplicate" aria-label="Duplicate">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                  <a [routerLink]="['/income', income._id, 'edit']" class="il-action-btn edit" ftTip="Edit" aria-label="Edit">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </a>
                  <button (click)="confirmDelete(income)" class="il-action-btn delete" ftTip="Delete" aria-label="Delete">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                  </button>
                </div>
              </div>
            </div>
          }
        </div>

        <app-bulk-action-bar [count]="selected().size" (cleared)="clearSelection()">
          <button class="btn btn-danger btn-sm" (click)="bulkDelete()">Delete selected</button>
          <button class="btn btn-secondary btn-sm" (click)="exportSelected()">Export selected</button>
        </app-bulk-action-bar>

        @if (pagination().pages > 1) {
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium" style="color: var(--color-text-muted);">{{ (lq.page() - 1) * lq.limit() + 1 }}–{{ Math.min(lq.page() * lq.limit(), pagination().total) }} of {{ pagination().total }}</span>
            <div class="flex items-center gap-1">
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() === 1" (click)="lq.prevPage()">‹ Prev</button>
              <span class="text-sm" style="padding:0 0.5rem;color:var(--color-text-secondary);">{{ lq.page() }} / {{ pagination().pages }}</span>
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() >= pagination().pages" (click)="lq.nextPage()">Next ›</button>
            </div>
          </div>
        }
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog [config]="deleteConfig" (confirmed)="deleteIncome()" (cancelled)="showDeleteConfirm.set(false)" />
    }
  `,
})
export class IncomeListComponent {
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly pdfExport = inject(PdfExportService);

  readonly accent = '#10B981';
  readonly Math = Math;
  readonly sourceOptions: SelectOption[] = INCOME_SOURCES.map(s => ({ value: s.value, label: s.label }));
  readonly recurringOptions: SelectOption[] = [{ value: 'true', label: 'Recurring' }, { value: 'false', label: 'One-off' }];

  readonly sorts: SortOption[] = [
    { value: 'transactionDate', label: 'Date' },
    { value: 'amount', label: 'Amount' },
    { value: 'createdAt', label: 'Recently added' },
    { value: 'title', label: 'Title' },
    { value: 'source', label: 'Source' },
  ];

  readonly lq = createListQuery({
    defaultSort: 'transactionDate',
    defaultPeriod: 'month',
    pageSize: 15,
    filterKeys: ['source', 'isRecurring', 'minAmount', 'maxAmount'],
    labelFor: (key, value) => {
      switch (key) {
        case 'source': return this.getSourceLabel(value);
        case 'isRecurring': return value === 'true' ? 'Recurring' : 'One-off';
        case 'minAmount': return `≥ ${value}`;
        case 'maxAmount': return `≤ ${value}`;
        default: return `${key}: ${value}`;
      }
    },
  });

  private readonly result = signal<ListResult<Income>>(EMPTY);
  readonly loading = signal(false);
  readonly selected = signal<Set<string>>(new Set());
  readonly showDeleteConfirm = signal(false);
  private readonly reloadTick = signal(0);
  private incomeToDelete: string | null = null;

  readonly incomes = computed(() => this.result().items);
  readonly summary = computed<ListSummary>(() => this.result().summary);
  readonly pagination = computed<PaginationMeta>(() => this.result().pagination);
  readonly allOnPageSelected = computed(() => this.incomes().length > 0 && this.incomes().every(i => this.selected().has(i._id)));
  readonly activeSortLabel = computed(() => this.sorts.find(s => s.value === this.lq.sortBy())?.label ?? 'date');

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Income', message: 'Are you sure you want to delete this income entry? It will be moved to Trash.',
    confirmLabel: 'Delete', cancelLabel: 'Cancel', isDanger: true,
  };

  constructor() {
    toObservable(computed(() => ({ params: this.lq.params(), _tick: this.reloadTick() }))).pipe(
      tap(() => this.loading.set(true)),
      switchMap(({ params }) => this.incomeService.list(params).pipe(
        catchError(() => { this.toast.error('Failed to load income'); return of(EMPTY); }))),
      takeUntilDestroyed(),
    ).subscribe(res => { this.result.set(res); this.loading.set(false); });
  }

  private reload(): void { this.reloadTick.update(n => n + 1); }

  toggleSelect(id: string): void {
    this.selected.update(s => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  toggleSelectAll(): void {
    this.selected.update(s => {
      if (this.allOnPageSelected()) return new Set();
      const next = new Set(s); this.incomes().forEach(i => next.add(i._id)); return next;
    });
  }
  clearSelection(): void { this.selected.set(new Set()); }

  confirmDelete(income: Income): void { this.incomeToDelete = income._id; this.showDeleteConfirm.set(true); }

  deleteIncome(): void {
    if (!this.incomeToDelete) return;
    this.showDeleteConfirm.set(false);
    const id = this.incomeToDelete; this.incomeToDelete = null;
    this.incomeService.deleteIncome(id).subscribe({
      next: () => { this.toast.success('Income deleted'); this.reload(); },
      error: () => this.toast.error('Failed to delete income'),
    });
  }

  bulkDelete(): void {
    const ids = [...this.selected()];
    if (!ids.length) return;
    forkJoin(ids.map(id => this.incomeService.deleteIncome(id))).subscribe({
      next: () => { this.toast.success(`Deleted ${ids.length} entr${ids.length === 1 ? 'y' : 'ies'}`); this.clearSelection(); this.reload(); },
      error: () => this.toast.error('Some deletions failed'),
    });
  }

  duplicate(i: Income): void {
    const copy: Partial<Income> = {
      title: `${i.title} (copy)`, amount: i.amount, source: i.source, transactionDate: new Date().toISOString(),
      notes: i.notes, isRecurring: i.isRecurring, recurringInterval: i.recurringInterval, countInTotals: i.countInTotals,
    };
    this.incomeService.createIncome(copy).subscribe({
      next: () => { this.toast.success('Income duplicated'); this.reload(); },
      error: () => this.toast.error('Failed to duplicate'),
    });
  }

  private fetchAllMatching() {
    const total = this.pagination().total || this.incomes().length;
    const per = 100;
    const pages = Math.max(1, Math.ceil(total / per));
    const calls = Array.from({ length: pages }, (_, i) =>
      this.incomeService.list({ ...this.lq.params(), page: i + 1, limit: per }).pipe(map(r => r.items)));
    return forkJoin(calls).pipe(map(chunks => chunks.flat()));
  }

  exportPDF(): void {
    this.fetchAllMatching().subscribe(rows => {
      if (!rows.length) return;
      this.pdfExport.exportIncome(rows, `Income · ${this.lq.periodLabel()}`);
      this.toast.success(`PDF · ${rows.length} entries`);
    });
  }
  exportCSV(): void { this.fetchAllMatching().subscribe(rows => this.downloadCSV(rows)); }
  exportSelected(): void {
    const ids = this.selected();
    this.downloadCSV(this.incomes().filter(i => ids.has(i._id)));
  }

  private downloadCSV(rows: Income[]): void {
    if (!rows.length) return;
    const header = ['Date', 'Title', 'Source', 'Amount', 'Recurring', 'Notes'];
    const lines = rows.map(i => [
      new Date(i.transactionDate).toLocaleDateString(),
      `"${i.title.replace(/"/g, '""')}"`,
      this.getSourceLabel(i.source),
      i.amount.toFixed(2),
      i.isRecurring ? 'Yes' : 'No',
      `"${(i.notes ?? '').replace(/"/g, '""')}"`,
    ].join(','));
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `income_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    this.toast.success(`CSV · ${rows.length} entries`);
  }

  getSourceLabel(source: string): string { return INCOME_SOURCES.find(s => s.value === source)?.label ?? source; }
}
