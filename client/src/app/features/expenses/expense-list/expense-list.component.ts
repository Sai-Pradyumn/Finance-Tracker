import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgStyle } from '@angular/common';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap, tap, catchError, forkJoin, map } from 'rxjs';
import { ExpenseService } from '../services/expense.service';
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
import {
  Expense, ListResult, ListSummary, PaginationMeta,
  EXPENSE_CATEGORIES, PAYMENT_METHODS, ConfirmDialogConfig, getCategoryById,
} from '../../../shared/types/index';

const EMPTY: ListResult<Expense> = {
  items: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 }, summary: { sum: 0, count: 0, avg: 0, min: 0, max: 0 },
};

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule, NgStyle,
    SkeletonComponent, ConfirmDialogComponent,
    ListToolbarComponent, BulkActionBarComponent, BookmarkBtnComponent,
    SelectDropdownComponent, TooltipDirective,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    .el-banner { position: relative; border-radius: 1.5rem; overflow: hidden; background: linear-gradient(135deg, #FF5C5C 0%, #C0392B 100%); padding: 1.75rem 2rem; box-shadow: 0 8px 32px rgba(255,92,92,0.3); }
    .el-banner-texture { position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px); background-size: 22px 22px; }
    .el-banner-ring { position: absolute; border-radius: 9999px; pointer-events: none; border: 1.5px solid rgba(255,255,255,0.12); }
    .el-banner-ring-1 { width: 280px; height: 280px; top: -100px; right: -80px; }
    .el-banner-ring-2 { width: 180px; height: 180px; top: -50px; right: -20px; opacity: 0.7; }
    .el-row { display: flex; align-items: center; gap: 1rem; padding: 0.875rem 1.25rem; transition: background 0.15s ease, padding-left 0.18s ease; position: relative; }
    .el-row::before { content: ''; position: absolute; left: 0; top: 15%; height: 70%; width: 3px; border-radius: 0 2px 2px 0; background: #FF5C5C; transform: scaleY(0); transition: transform 0.22s cubic-bezier(0.34,1.56,0.64,1); }
    .el-row:hover { background: rgba(255,92,92,0.04); padding-left: 1.5rem; }
    .el-row:hover::before { transform: scaleY(1); }
    .el-row.sel { background: rgba(255,92,92,0.07); }
    /* Right cluster: amount sits at the end; on hover it slides left and the action tray unfurls */
    .el-right { display: flex; align-items: center; gap: 0.6rem; flex-shrink: 0; margin-left: auto; }
    .el-tray { display: flex; align-items: center; gap: 0.3rem; max-width: 0; overflow: hidden; opacity: 0; transition: max-width 0.34s cubic-bezier(0.22,1,0.36,1), opacity 0.22s ease; }
    .el-row:hover .el-tray { max-width: 12rem; opacity: 1; }
    .el-tray > * { transform: translateX(10px); opacity: 0; transition: transform 0.32s cubic-bezier(0.34,1.56,0.64,1), opacity 0.26s ease; }
    .el-row:hover .el-tray > * { transform: translateX(0); opacity: 1; }
    .el-row:hover .el-tray > *:nth-child(1) { transition-delay: 0.04s; }
    .el-row:hover .el-tray > *:nth-child(2) { transition-delay: 0.09s; }
    .el-row:hover .el-tray > *:nth-child(3) { transition-delay: 0.14s; }
    .el-row:hover .el-tray > *:nth-child(4) { transition-delay: 0.19s; }
    .el-action-btn { width: 32px; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; background: var(--color-surface-raised); border: 1px solid var(--color-border); color: var(--color-text-muted); transition: border-color 0.16s, color 0.16s, transform 0.16s cubic-bezier(0.34,1.56,0.64,1), background 0.16s; cursor: pointer; text-decoration: none; }
    .el-action-btn:hover { transform: translateY(-2px) scale(1.06); }
    .el-action-btn.edit:hover { border-color: rgba(255,92,92,0.45); color: #FF5C5C; background: rgba(255,92,92,0.08); }
    .el-action-btn.delete:hover { border-color: rgba(239,68,68,0.45); color: #EF4444; background: rgba(239,68,68,0.08); }
    .el-kpi { display: flex; flex-direction: column; gap: 2px; padding: 0.625rem 1rem; border-radius: 12px; background: rgba(255,255,255,0.1); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.15); flex-shrink: 0; }
    .el-kpi-label { font-size: 0.6rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.09em; color: rgba(255,255,255,0.7); }
    .el-kpi-value { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 700; color: #fff; line-height: 1; }
    .el-cat-icon { width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.125rem; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .el-row:hover .el-cat-icon { transform: scale(1.1) rotate(-4deg); }
    .el-amount { font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 800; letter-spacing: -0.025em; color: #FF4757; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .el-row:hover .el-amount { transform: scale(1.04); }
    .el-export-btn { display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.375rem 0.875rem; border-radius: 8px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text-secondary); cursor: pointer; transition: background 0.15s, border-color 0.15s; }
    .el-export-btn:hover { background: var(--color-bg-secondary); border-color: var(--color-border-strong); }
    .el-export-pdf { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; border: none; }
    .el-mini { width: auto; padding: 0.5rem 0.625rem; font-size: 0.82rem; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ══ Banner — totals across ALL pages for the active period ══ -->
      <div class="el-banner">
        <div class="el-banner-texture"></div>
        <div class="el-banner-ring el-banner-ring-1"></div>
        <div class="el-banner-ring el-banner-ring-2"></div>
        <div class="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p style="font-size:0.65rem;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:rgba(255,255,255,0.65);margin-bottom:0.375rem;">Money In &amp; Out · Expenses · {{ lq.periodLabel() }}</p>
            <div style="font-family:'JetBrains Mono',monospace;font-size:2.5rem;font-weight:900;color:#fff;letter-spacing:-0.04em;line-height:1;">
              −{{ summary().sum | currencyFormat }}
            </div>
            <p style="font-size:0.8rem;color:rgba(255,255,255,0.65);margin-top:0.375rem;">{{ summary().count }} {{ summary().count === 1 ? 'entry' : 'entries' }} matching</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <div class="el-kpi"><span class="el-kpi-label">Average</span><span class="el-kpi-value">{{ summary().avg | currencyFormat }}</span></div>
            <div class="el-kpi"><span class="el-kpi-label">Largest</span><span class="el-kpi-value">{{ summary().max | currencyFormat }}</span></div>
            <a routerLink="/expenses/new"
              style="display:inline-flex;align-items:center;gap:0.375rem;background:rgba(255,255,255,0.95);color:#C0392B;border-radius:2rem;padding:0.625rem 1.25rem;font-size:0.875rem;font-weight:800;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,0.15);">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Add Expense
            </a>
          </div>
        </div>
      </div>

      <!-- ══ Toolbar: period + search + sort + filters + chips ══ -->
      <div class="ft-card" style="padding:1rem;display:flex;flex-direction:column;gap:0.75rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <span style="font-size:0.75rem;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.07em;">Find &amp; filter</span>
          <div class="flex items-center gap-2">
            <button class="el-export-btn" (click)="exportCSV()" [disabled]="!summary().count">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              CSV
            </button>
            <button class="el-export-btn el-export-pdf" (click)="exportPDF()" [disabled]="!summary().count">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              PDF
            </button>
          </div>
        </div>

        <app-list-toolbar [lq]="lq" [sorts]="sorts" [accent]="accent" searchPlaceholder="Search title, notes, tags, amount…">
          <div style="width:13rem;">
            <app-select-dropdown [accent]="accent" [options]="categoryOptions" placeholder="All categories"
              [ngModel]="lq.getFilter('categoryId') ?? ''" (changed)="lq.setFilter('categoryId', $event)" />
          </div>
          <div style="width:11rem;">
            <app-select-dropdown [accent]="accent" [options]="paymentOptions" placeholder="Any method"
              [ngModel]="lq.getFilter('paymentMethod') ?? ''" (changed)="lq.setFilter('paymentMethod', $event)" />
          </div>
          <div style="width:9.5rem;">
            <app-select-dropdown [accent]="accent" [options]="recurringOptions" placeholder="All types"
              [ngModel]="lq.getFilter('isRecurring') ?? ''" (changed)="lq.setFilter('isRecurring', $event)" />
          </div>
          <div style="width:10.5rem;">
            <app-select-dropdown [accent]="accent" [options]="attachmentOptions" placeholder="Any receipts"
              [ngModel]="lq.getFilter('hasAttachments') ?? ''" (changed)="lq.setFilter('hasAttachments', $event)" />
          </div>
          <input type="number" class="ft-input el-mini" style="width:6.5rem;" placeholder="Min ₹"
                 [ngModel]="lq.getFilter('minAmount') ?? ''" (ngModelChange)="lq.setFilter('minAmount', $event)" aria-label="Minimum amount" />
          <input type="number" class="ft-input el-mini" style="width:6.5rem;" placeholder="Max ₹"
                 [ngModel]="lq.getFilter('maxAmount') ?? ''" (ngModelChange)="lq.setFilter('maxAmount', $event)" aria-label="Maximum amount" />
        </app-list-toolbar>
      </div>

      <!-- ══ List ══ -->
      @if (loading()) {
        <app-skeleton variant="table" />
      } @else if (expenses().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">💸</div>
            <p class="ft-empty-title">No expenses found</p>
            <p class="ft-empty-sub">{{ lq.hasActiveFilters() ? 'Try adjusting your filters or period' : 'Start tracking your spending for ' + lq.periodLabel() }}</p>
            @if (!lq.hasActiveFilters()) {
              <a routerLink="/expenses/new" class="btn-coral" style="margin-top: 0.5rem;">Add Your First Expense</a>
            } @else {
              <button class="btn btn-ghost btn-sm" style="margin-top:0.5rem;" (click)="lq.clearAll()">Clear filters</button>
            }
          </div>
        </div>
      } @else {
        <!-- select-all row -->
        <div style="display:flex;align-items:center;gap:0.625rem;padding:0 0.25rem;">
          <input type="checkbox" [checked]="allOnPageSelected()" (change)="toggleSelectAll()" aria-label="Select all on page" />
          <span style="font-size:0.78rem;color:var(--color-text-muted);">
            Showing {{ expenses().length }} of {{ pagination().total }} · sorted by {{ activeSortLabel() }} {{ lq.sortOrder() === 'asc' ? '↑' : '↓' }}
          </span>
        </div>

        <div class="ft-card" style="padding: 0; overflow: hidden;">
          @for (expense of expenses(); track expense._id; let first = $first) {
            <div class="el-row" [class.sel]="selected().has(expense._id)" [style.border-top]="first ? 'none' : '1px solid var(--color-border)'">
              <input type="checkbox" [checked]="selected().has(expense._id)" (change)="toggleSelect(expense._id)" aria-label="Select expense" />
              <div class="el-cat-icon" [ngStyle]="{ background: getCategoryColor(expense.categoryId) + '18' }">{{ getCategoryIcon(expense.categoryId) }}</div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ expense.title }}</span>
                  <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    [ngStyle]="{ background: getCategoryColor(expense.categoryId) + '18', color: getCategoryColor(expense.categoryId) }">{{ getCategoryName(expense.categoryId) }}</span>
                  @if (expense.isRecurring) { <span class="badge badge-blue text-[10px] flex-shrink-0">🔁 Recurring</span> }
                  @if (expense.countInTotals === false) { <span class="badge text-[10px] flex-shrink-0" style="background:rgba(107,114,128,0.12);color:#6B7280;border:1px solid rgba(107,114,128,0.2);">Excluded</span> }
                  @if (expense.attachments && expense.attachments.length) { <span class="badge badge-gray text-[10px] flex-shrink-0">📎 {{ expense.attachments.length }}</span> }
                  @for (tag of expense.tags.slice(0, 2); track tag) { <span class="badge badge-gray text-[10px] flex-shrink-0">{{ tag }}</span> }
                </div>
                <div class="flex items-center gap-3 mt-0.5">
                  <span class="text-xs" style="color: var(--color-text-muted);">{{ expense.transactionDate | dateFormat:'medium' }}</span>
                  @if (expense.paymentMethod) { <span class="text-[10px] font-medium" style="color: var(--color-text-muted);">· {{ formatPaymentMethod(expense.paymentMethod) }}</span> }
                </div>
              </div>
              <div class="el-right">
                <div class="el-amount">−{{ expense.amount | currencyFormat }}</div>
                <div class="el-tray">
                  <app-bookmark-btn [itemId]="expense._id" itemType="expense" [label]="expense.title" [amount]="expense.amount" [date]="expense.transactionDate" />
                  <button (click)="duplicate(expense)" class="el-action-btn edit" ftTip="Duplicate" aria-label="Duplicate">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                  <a [routerLink]="['/expenses', expense._id, 'edit']" class="el-action-btn edit" ftTip="Edit" aria-label="Edit">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </a>
                  <button (click)="confirmDelete(expense)" class="el-action-btn delete" ftTip="Delete" aria-label="Delete">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                  </button>
                </div>
              </div>
            </div>
          }
        </div>

        <!-- bulk action bar -->
        <app-bulk-action-bar [count]="selected().size" (cleared)="clearSelection()">
          <button class="btn btn-danger btn-sm" (click)="bulkDelete()">Delete selected</button>
          <button class="btn btn-secondary btn-sm" (click)="exportSelected()">Export selected</button>
        </app-bulk-action-bar>

        <!-- pagination -->
        @if (pagination().pages > 1) {
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium" style="color: var(--color-text-muted);">
              {{ (lq.page() - 1) * lq.limit() + 1 }}–{{ Math.min(lq.page() * lq.limit(), pagination().total) }} of {{ pagination().total }}
            </span>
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
      <app-confirm-dialog [config]="deleteConfig" (confirmed)="deleteExpense()" (cancelled)="showDeleteConfirm.set(false)" />
    }
  `,
})
export class ExpenseListComponent {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly pdfExport = inject(PdfExportService);

  readonly accent = '#FF5C5C';
  readonly Math = Math;
  readonly categoryOptions: SelectOption[] = EXPENSE_CATEGORIES.map(c => ({ value: c.id, label: c.name, icon: c.icon }));
  readonly paymentOptions: SelectOption[] = PAYMENT_METHODS.map(p => ({ value: p.value, label: p.label }));
  readonly recurringOptions: SelectOption[] = [{ value: 'true', label: 'Recurring' }, { value: 'false', label: 'One-off' }];
  readonly attachmentOptions: SelectOption[] = [{ value: 'true', label: '📎 Has receipt' }];

  readonly sorts: SortOption[] = [
    { value: 'transactionDate', label: 'Date' },
    { value: 'amount', label: 'Amount' },
    { value: 'createdAt', label: 'Recently added' },
    { value: 'title', label: 'Title' },
    { value: 'categoryId', label: 'Category' },
  ];

  readonly lq = createListQuery({
    defaultSort: 'transactionDate',
    defaultPeriod: 'month',
    pageSize: 15,
    filterKeys: ['categoryId', 'paymentMethod', 'isRecurring', 'minAmount', 'maxAmount', 'hasAttachments', 'tags'],
    labelFor: (key, value) => {
      switch (key) {
        case 'categoryId': return getCategoryById(value)?.name ?? value;
        case 'paymentMethod': return this.formatPaymentMethod(value);
        case 'isRecurring': return value === 'true' ? 'Recurring' : 'One-off';
        case 'hasAttachments': return 'Has receipt';
        case 'minAmount': return `≥ ${value}`;
        case 'maxAmount': return `≤ ${value}`;
        case 'tags': return `#${value}`;
        default: return `${key}: ${value}`;
      }
    },
  });

  private readonly result = signal<ListResult<Expense>>(EMPTY);
  readonly loading = signal(false);
  readonly selected = signal<Set<string>>(new Set());
  readonly showDeleteConfirm = signal(false);
  private readonly reloadTick = signal(0);
  private expenseToDelete: string | null = null;

  readonly expenses = computed(() => this.result().items);
  readonly summary = computed<ListSummary>(() => this.result().summary);
  readonly pagination = computed<PaginationMeta>(() => this.result().pagination);
  readonly allOnPageSelected = computed(() => this.expenses().length > 0 && this.expenses().every(e => this.selected().has(e._id)));
  readonly activeSortLabel = computed(() => this.sorts.find(s => s.value === this.lq.sortBy())?.label ?? 'date');

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Expense',
    message: 'Are you sure you want to delete this expense? It will be moved to Trash.',
    confirmLabel: 'Delete', cancelLabel: 'Cancel', isDanger: true,
  };

  constructor() {
    toObservable(computed(() => ({ params: this.lq.params(), _tick: this.reloadTick() }))).pipe(
      tap(() => this.loading.set(true)),
      switchMap(({ params }) => this.expenseService.list(params).pipe(
        catchError(() => { this.toast.error('Failed to load expenses'); return of(EMPTY); })
      )),
      takeUntilDestroyed(),
    ).subscribe(res => { this.result.set(res); this.loading.set(false); });
  }

  private reload(): void { this.reloadTick.update(n => n + 1); }

  // ── Selection ─────────────────────────────────────────────────────────────
  toggleSelect(id: string): void {
    this.selected.update(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  toggleSelectAll(): void {
    this.selected.update(s => {
      if (this.allOnPageSelected()) return new Set();
      const next = new Set(s);
      this.expenses().forEach(e => next.add(e._id));
      return next;
    });
  }
  clearSelection(): void { this.selected.set(new Set()); }

  // ── Mutations ─────────────────────────────────────────────────────────────
  confirmDelete(expense: Expense): void { this.expenseToDelete = expense._id; this.showDeleteConfirm.set(true); }

  deleteExpense(): void {
    if (!this.expenseToDelete) return;
    this.showDeleteConfirm.set(false);
    const id = this.expenseToDelete;
    this.expenseToDelete = null;
    this.expenseService.deleteExpense(id).subscribe({
      next: () => { this.toast.success('Expense deleted'); this.reload(); },
      error: () => this.toast.error('Failed to delete expense'),
    });
  }

  bulkDelete(): void {
    const ids = [...this.selected()];
    if (!ids.length) return;
    forkJoin(ids.map(id => this.expenseService.deleteExpense(id))).subscribe({
      next: () => { this.toast.success(`Deleted ${ids.length} expense${ids.length === 1 ? '' : 's'}`); this.clearSelection(); this.reload(); },
      error: () => this.toast.error('Some deletions failed'),
    });
  }

  duplicate(e: Expense): void {
    const copy: Partial<Expense> = {
      title: `${e.title} (copy)`, amount: e.amount, categoryId: e.categoryId, subCategoryId: e.subCategoryId,
      paymentMethod: e.paymentMethod, transactionDate: new Date().toISOString(), notes: e.notes,
      tags: e.tags, isRecurring: e.isRecurring, recurringInterval: e.recurringInterval, countInTotals: e.countInTotals,
    };
    this.expenseService.createExpense(copy).subscribe({
      next: () => { this.toast.success('Expense duplicated'); this.reload(); },
      error: () => this.toast.error('Failed to duplicate'),
    });
  }

  // ── Export (respects the active filters across ALL pages) ──────────────────
  private fetchAllMatching() {
    const total = this.pagination().total || this.expenses().length;
    const per = 100;
    const pages = Math.max(1, Math.ceil(total / per));
    const calls = Array.from({ length: pages }, (_, i) =>
      this.expenseService.list({ ...this.lq.params(), page: i + 1, limit: per }).pipe(map(r => r.items)));
    return forkJoin(calls).pipe(map(chunks => chunks.flat()));
  }

  exportPDF(): void {
    this.fetchAllMatching().subscribe(rows => {
      if (!rows.length) return;
      this.pdfExport.exportExpenses(rows, `Expenses · ${this.lq.periodLabel()}`);
      this.toast.success(`PDF · ${rows.length} expenses`);
    });
  }

  exportCSV(): void {
    this.fetchAllMatching().subscribe(rows => this.downloadCSV(rows));
  }

  exportSelected(): void {
    const ids = this.selected();
    const rows = this.expenses().filter(e => ids.has(e._id));
    this.downloadCSV(rows);
  }

  private downloadCSV(rows: Expense[]): void {
    if (!rows.length) return;
    const header = ['Date', 'Title', 'Category', 'Payment Method', 'Amount', 'Tags', 'Recurring', 'Notes'];
    const lines = rows.map(e => [
      new Date(e.transactionDate).toLocaleDateString(),
      `"${e.title.replace(/"/g, '""')}"`,
      getCategoryById(e.categoryId)?.name ?? e.categoryId,
      this.formatPaymentMethod(e.paymentMethod),
      e.amount.toFixed(2),
      `"${(e.tags ?? []).join(', ')}"`,
      e.isRecurring ? 'Yes' : 'No',
      `"${(e.notes ?? '').replace(/"/g, '""')}"`,
    ].join(','));
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `expenses_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    this.toast.success(`CSV · ${rows.length} expenses`);
  }

  // ── Lookups ───────────────────────────────────────────────────────────────
  getCategoryName(id: string): string { return getCategoryById(id)?.name ?? 'Other'; }
  getCategoryIcon(id: string): string { return getCategoryById(id)?.icon ?? '📦'; }
  getCategoryColor(id: string): string { return getCategoryById(id)?.color ?? '#6B7280'; }
  formatPaymentMethod(method: string): string { return PAYMENT_METHODS.find(p => p.value === method)?.label ?? method; }
}
